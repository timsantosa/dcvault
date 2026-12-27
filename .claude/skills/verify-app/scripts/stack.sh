#!/usr/bin/env bash
# Local stack for verify-app: backend (dcvault, Node 16, :8080) and Metro (DCVault app, Node 24, :8081).
#
#   stack.sh start [backend|metro|all]   start what is not already running (default all)
#   stack.sh stop  [backend|metro|all]   stop only what this script started
#   stack.sh status
#   stack.sh reload                      reload every app connected to Metro (same as pressing r)
#   stack.sh build-web                   rebuild client/js/react-components.js (after client/react changes)
#
# Logs and pids: qa-evidence/.stack/. Something already on a port (e.g. your own `npm start`) is
# reused, never killed.
set -euo pipefail

source "$(dirname "$0")/paths.sh"
BACKEND_DIR="$DCVAULT_DIR"
export EXPO_NO_TELEMETRY=1

load_nvm() { export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"; source "$NVM_DIR/nvm.sh" >/dev/null; }
listening() { lsof -iTCP:"$1" -sTCP:LISTEN -nP >/dev/null 2>&1; }
backend_ready() { [ "$(curl -s -o /dev/null -w '%{http_code}' localhost:8080/ || true)" = "200" ]; }
metro_ready() { curl -s localhost:8081/status 2>/dev/null | grep -q 'packager-status:running'; }

wait_for() { # name check seconds log
  local i
  for ((i = 0; i < $3; i++)); do
    if $2; then echo "$1 ready"; return 0; fi
    sleep 1
  done
  echo "$1 not ready after $3s; last log lines:" >&2
  tail -20 "$4" >&2
  return 1
}

kill_tree() {
  local pid=$1 child
  for child in $(pgrep -P "$pid" 2>/dev/null); do kill_tree "$child"; done
  kill "$pid" 2>/dev/null || true
}

# Runs a command in the background in <dir> on the Node version from that dir's .nvmrc.
# nvm.sh does not work under `set -eu`, so the subshell turns those off. All of the subshell's
# output goes to <log>, so callers piping this script's output are not held open.
launch() { # name dir log command...
  local name=$1 dir=$2 log=$3; shift 3
  (
    set +eu
    cd "$dir" || exit 1
    load_nvm
    nvm use >/dev/null || { echo "nvm use failed in $dir"; exit 1; }
    echo "[$name] node $(node -v) in $dir"
    exec nohup "$@" </dev/null
  ) >"$log" 2>&1 &
  echo $! >"$STATE/$name.pid"
}

start_backend() {
  if listening 8080; then echo "backend: already on :8080, reusing"; return 0; fi
  launch backend "$BACKEND_DIR" "$STATE/backend.log" node server/app.js
  wait_for backend backend_ready 60 "$STATE/backend.log"
}

start_metro() {
  if listening 8081; then echo "metro: already on :8081, reusing"; return 0; fi
  launch metro "$APP_DIR" "$STATE/metro.log" npx expo start --dev-client --port 8081
  wait_for metro metro_ready 120 "$STATE/metro.log"
}

stop_one() {
  local name=$1 pidfile="$STATE/$1.pid"
  if [ -f "$pidfile" ]; then
    kill_tree "$(cat "$pidfile")"
    rm -f "$pidfile"
    echo "$name: stopped"
  else
    echo "$name: not started by this script, left alone"
  fi
}

status() {
  if backend_ready; then echo "backend: up :8080"; else echo "backend: down"; fi
  if metro_ready; then echo "metro:   up :8081"; else echo "metro:   down"; fi
  echo "logs: $STATE"
}

# Metro reloads apps by broadcasting {method: 'reload'} on its /message websocket.
reload_apps() {
  metro_ready || { echo "metro is not running" >&2; exit 1; }
  ( set +eu; cd "$APP_DIR" && load_nvm && nvm use >/dev/null && node -e "
    const ws = new (require('ws'))('ws://localhost:8081/message');
    ws.on('open', () => { ws.send(JSON.stringify({ version: 2, method: 'reload' })); setTimeout(() => ws.close(), 300); });
    ws.on('close', () => console.log('reload sent to connected apps'));
    ws.on('error', (e) => { console.error('reload failed: ' + e.message); process.exit(1); });
  " )
}

cmd=${1:-status}
what=${2:-all}
case "$cmd" in
  start)
    if [[ "$what" == all || "$what" == backend ]]; then start_backend; fi
    if [[ "$what" == all || "$what" == metro ]]; then start_metro; fi
    ;;
  stop)
    if [[ "$what" == all || "$what" == backend ]]; then stop_one backend; fi
    if [[ "$what" == all || "$what" == metro ]]; then stop_one metro; fi
    ;;
  status) status ;;
  reload) reload_apps ;;
  build-web)
    ( set +eu; cd "$BACKEND_DIR" && load_nvm && nvm use >/dev/null && npm run build 2>&1 | tail -5 )
    ;;
  *) echo "usage: stack.sh start|stop [backend|metro|all] | status | reload | build-web" >&2; exit 1 ;;
esac
