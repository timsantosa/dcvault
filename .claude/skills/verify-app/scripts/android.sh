#!/usr/bin/env bash
# Android emulator helpers for verify-app. Tapping and typing are done with computer use on the
# Emulator window until Claude Desktop has an Android panel.
#
#   android.sh boot [avd] [--cold] boot an emulator (default Pixel_10_Pro, else the first AVD) and wait
#                                  (--cold skips the saved snapshot; use it if a boot wedges offline)
#   android.sh quit                stop the emulator
#   android.sh open                adb reverse 8080/8081, open the dev build on local Metro
#   android.sh shot <file.png>
#   android.sh record-start <file.mp4>   (Android caps a recording at 3 minutes)
#   android.sh record-stop         stop and pull the recording to <file.mp4>
#   android.sh appearance light|dark
#   android.sh info
set -euo pipefail

PKG=com.dcvault.dcvault
# Reverse ports below make 127.0.0.1 on the device reach this Mac.
DEV_URL="exp+dcvault://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081"
DEVICE_FILE=/sdcard/verify-app-record.mp4
source "$(dirname "$0")/paths.sh"

device() { adb get-state >/dev/null 2>&1 || { echo "No emulator connected. Run: android.sh boot" >&2; exit 1; }; }

case "${1:-}" in
  boot)
    shift
    avd= cold=
    for arg in "$@"; do case "$arg" in --cold) cold=1 ;; *) avd=$arg ;; esac; done
    [ "$(adb get-state 2>/dev/null || true)" = device ] && { echo "already connected: $(adb devices | sed -n 2p)"; exit 0; }
    if pgrep -f qemu-system >/dev/null; then
      echo "An emulator is running but adb can't reach it (offline). Wait for it, or run: android.sh quit && android.sh boot --cold" >&2
      exit 1
    fi
    avds=$(emulator -list-avds)
    if [ -z "$avd" ]; then
      avd=$(echo "$avds" | grep -x Pixel_10_Pro || echo "$avds" | head -1)
    fi
    echo "$avds" | grep -qxF "$avd" || { echo "No AVD named $avd. Available:" >&2; echo "$avds" >&2; exit 1; }
    flags=(-no-snapshot-save)
    [ -n "$cold" ] && flags+=(-no-snapshot-load)
    nohup emulator -avd "$avd" "${flags[@]}" >"$STATE/emulator.log" 2>&1 </dev/null &
    emu=$!
    # `adb shell` blocks while a device is offline, so only call it once get-state says "device".
    for _ in $(seq 1 240); do
      if [ "$(adb get-state 2>/dev/null || true)" = device ] &&
         [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; then
        echo "booted $avd"; exit 0
      fi
      kill -0 "$emu" 2>/dev/null || { echo "emulator exited; see $STATE/emulator.log" >&2; tail -10 "$STATE/emulator.log" >&2; exit 1; }
      sleep 2
    done
    echo "emulator did not finish booting in 8 min; see $STATE/emulator.log. If it shows a snapshot load error, run: android.sh quit && android.sh boot --cold" >&2
    exit 1
    ;;
  quit)
    adb emu kill >/dev/null 2>&1 || true
    sleep 3
    pkill -f qemu-system 2>/dev/null || true
    echo "emulator stopped"
    ;;
  open)
    device
    adb shell pm path "$PKG" >/dev/null 2>&1 || {
      echo "Dev build $PKG is not installed on this emulator. Build it: cd polevaultapp/DCVault && npx expo run:android" >&2; exit 1; }
    adb reverse tcp:8080 tcp:8080 >/dev/null
    adb reverse tcp:8081 tcp:8081 >/dev/null
    adb shell am force-stop "$PKG"
    adb shell am start -a android.intent.action.VIEW -d "$DEV_URL" "$PKG" >/dev/null
    echo "opened $PKG on Metro :8081"
    ;;
  shot)
    device; [ -n "${2:-}" ] || { echo "usage: android.sh shot <file.png>" >&2; exit 1; }
    mkdir -p "$(dirname "$2")"
    adb exec-out screencap -p >"$2"
    echo "shot $2"
    ;;
  record-start)
    device; [ -n "${2:-}" ] || { echo "usage: android.sh record-start <file.mp4>" >&2; exit 1; }
    mkdir -p "$(dirname "$2")"
    # Emulator encoders reject full-res tall screens (e.g. 1280x2856), so record 720 wide at the
    # screen's aspect ratio (even dimensions).
    read -r w h < <(adb shell wm size | tr -d '\r' | sed -n 's/.*: \([0-9]*\)x\([0-9]*\)$/\1 \2/p' | tail -1)
    size="720x$(( (720 * h / w) / 2 * 2 ))"
    adb shell rm -f "$DEVICE_FILE"
    nohup adb shell screenrecord --size "$size" --bit-rate 6000000 "$DEVICE_FILE" >"$STATE/android-record.log" 2>&1 </dev/null &
    echo $! >"$STATE/android-record.pid"
    echo "$2" >"$STATE/android-record.file"
    echo "recording $2 (max 3 min)"
    ;;
  record-stop)
    [ -f "$STATE/android-record.pid" ] || { echo "no recording running" >&2; exit 1; }
    # SIGINT lets screenrecord finish the mp4; pull only after it has exited on the device.
    adb shell pkill -2 screenrecord 2>/dev/null || true
    for _ in $(seq 1 20); do adb shell pidof screenrecord >/dev/null 2>&1 || break; sleep 0.5; done
    kill "$(cat "$STATE/android-record.pid")" 2>/dev/null || true
    out=$(cat "$STATE/android-record.file")
    rm -f "$STATE/android-record.pid" "$STATE/android-record.file"
    adb pull "$DEVICE_FILE" "$out" >/dev/null 2>&1 && adb shell rm -f "$DEVICE_FILE"
    if [ ! -s "$out" ]; then
      echo "recording failed (empty file); see $STATE/android-record.log" >&2
      cat "$STATE/android-record.log" >&2
      exit 1
    fi
    echo "saved $out"
    ;;
  appearance)
    device; [ "${2:-}" = dark ] && v=yes || v=no
    adb shell cmd uimode night "$v" >/dev/null; echo "appearance ${2:-light}"
    ;;
  info)
    adb devices
    if adb shell pm path "$PKG" >/dev/null 2>&1; then echo "dev build installed"; else echo "dev build NOT installed (or no device)"; fi
    ;;
  *) sed -n 2,14p "$0"; exit 1 ;;
esac
