#!/usr/bin/env bash
# Serve the AW Improvers PWA locally.
cd "$(dirname "$0")"
PORT="${1:-8791}"
echo "AW Improvers → http://localhost:${PORT}/  (Ctrl+C to stop)"
exec python3 -m http.server "${PORT}" --bind 127.0.0.1
