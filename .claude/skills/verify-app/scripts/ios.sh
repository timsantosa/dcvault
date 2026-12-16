#!/usr/bin/env bash
# iOS simulator helpers for verify-app. Act on the booted simulator (the one the Claude Desktop
# simulator panel shows). Tapping and typing are done in the panel, not here.
#
#   ios.sh open                  open the dev build (com.dcvault.dcvault) on local Metro
#   ios.sh shot <file.png>       screenshot
#   ios.sh record-start <file.mp4>
#   ios.sh record-stop           finish the recording (the file is only valid after this)
#   ios.sh appearance light|dark
#   ios.sh info                  booted device and whether the dev build is installed
set -euo pipefail

BUNDLE=com.dcvault.dcvault
DEV_URL="exp+dcvault://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081"
source "$(dirname "$0")/paths.sh"

booted() { xcrun simctl list devices booted | grep -q Booted || { echo "No booted simulator. Boot one in the Claude Desktop simulator panel." >&2; exit 1; }; }

case "${1:-}" in
  open)
    booted
    xcrun simctl get_app_container booted "$BUNDLE" >/dev/null 2>&1 || {
      echo "Dev build $BUNDLE is not installed on this simulator. Build it: cd polevaultapp/DCVault && npx expo run:ios" >&2; exit 1; }
    xcrun simctl terminate booted "$BUNDLE" 2>/dev/null || true
    xcrun simctl openurl booted "$DEV_URL"
    echo "opened $BUNDLE on Metro :8081 (first bundle can take ~20s)"
    ;;
  shot)
    booted; [ -n "${2:-}" ] || { echo "usage: ios.sh shot <file.png>" >&2; exit 1; }
    mkdir -p "$(dirname "$2")"
    xcrun simctl io booted screenshot "$2" >/dev/null 2>&1
    echo "shot $2"
    ;;
  record-start)
    booted; [ -n "${2:-}" ] || { echo "usage: ios.sh record-start <file.mp4>" >&2; exit 1; }
    [ -f "$STATE/ios-record.pid" ] && kill -0 "$(cat "$STATE/ios-record.pid")" 2>/dev/null && {
      echo "a recording is already running; run record-stop first" >&2; exit 1; }
    mkdir -p "$(dirname "$2")"
    nohup xcrun simctl io booted recordVideo --codec=h264 --force "$2" >"$STATE/ios-record.log" 2>&1 </dev/null &
    echo $! >"$STATE/ios-record.pid"
    echo "$2" >"$STATE/ios-record.file"
    sleep 1
    echo "recording $2"
    ;;
  record-stop)
    [ -f "$STATE/ios-record.pid" ] || { echo "no recording running" >&2; exit 1; }
    pid=$(cat "$STATE/ios-record.pid")
    kill -INT "$pid" 2>/dev/null || true
    for _ in $(seq 1 20); do kill -0 "$pid" 2>/dev/null || break; sleep 0.5; done
    echo "saved $(cat "$STATE/ios-record.file")"
    rm -f "$STATE/ios-record.pid" "$STATE/ios-record.file"
    ;;
  appearance)
    booted; xcrun simctl ui booted appearance "${2:?light or dark}"; echo "appearance ${2}"
    ;;
  info)
    xcrun simctl list devices booted | grep Booted || echo "no booted simulator"
    if xcrun simctl get_app_container booted "$BUNDLE" >/dev/null 2>&1; then echo "dev build installed"; else echo "dev build NOT installed"; fi
    ;;
  *) sed -n 2,11p "$0"; exit 1 ;;
esac
