#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_VENV="$ROOT_DIR/backend/venv"
FRONTEND_DIR="$ROOT_DIR/frontend"

if [[ ! -d "$BACKEND_VENV" || ! -f "$BACKEND_VENV/bin/activate" ]]; then
  printf 'Error: backend/venv is missing. Create the backend virtual environment first.\n' >&2
  exit 1
fi

if [[ ! -d "$FRONTEND_DIR/node_modules" ]]; then
  printf 'Error: frontend/node_modules is missing. Install frontend dependencies first.\n' >&2
  exit 1
fi

addresses="$(hostname -I 2>/dev/null || true)"
wifi_address=''
for address in $addresses; do
  case "$address" in
    192.168.*|10.*)
      wifi_address="$address"
      break
      ;;
    172.*)
      second_octet="${address#172.}"
      second_octet="${second_octet%%.*}"
      if [[ "$second_octet" =~ ^[0-9]+$ ]] \
        && (( second_octet >= 16 && second_octet <= 31 \
          && second_octet != 17 && second_octet != 18 )); then
        wifi_address="$address"
        break
      fi
      ;;
  esac
done

if [[ -z "$wifi_address" ]]; then
  printf 'Error: no supported Wi-Fi address found in hostname -I output.\n' >&2
  exit 1
fi

BACKEND_PID=''
FRONTEND_PID=''
REUSE_FRONTEND=false

if command -v curl >/dev/null 2>&1; then
  frontend_response="$(curl -fsS --max-time 2 http://127.0.0.1:5173/ 2>/dev/null || true)"
  if [[ "$frontend_response" == *'/@vite/client'* ]]; then
    REUSE_FRONTEND=true
  fi
fi

cleanup() {
  trap - EXIT INT TERM
  for pid in "${FRONTEND_PID:-}" "${BACKEND_PID:-}"; do
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      kill -TERM "$pid" 2>/dev/null || true
    fi
  done
  for pid in "${FRONTEND_PID:-}" "${BACKEND_PID:-}"; do
    if [[ -n "$pid" ]]; then
      wait "$pid" 2>/dev/null || true
    fi
  done
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

source "$BACKEND_VENV/bin/activate"
cd "$ROOT_DIR/backend"
python manage.py runserver 0.0.0.0:8000 &
BACKEND_PID=$!

if [[ "$REUSE_FRONTEND" == true ]]; then
  printf 'Reusing the existing Vite frontend on port 5173.\n'
else
  cd "$FRONTEND_DIR"
  npm run dev &
  FRONTEND_PID=$!
fi

printf 'On your phone (same Wi-Fi, not mobile data), open http://%s:5173\n' "$wifi_address"
if [[ -n "$FRONTEND_PID" ]]; then
  wait -n "$BACKEND_PID" "$FRONTEND_PID"
else
  wait "$BACKEND_PID"
fi
