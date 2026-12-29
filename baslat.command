#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then echo "Bu bilgisayarda Node.js yok. https://nodejs.org adresinden LTS sürümünü kurup yeniden deneyin."; read -r _; exit 1; fi
node araclar/sunucu.mjs
