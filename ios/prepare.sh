#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
export KNOX_ROOT="${KNOX_ROOT:-$PWD}"
for module in Run Web; do
  if [[ "${KNOX_CACHED:-0}" != 1 ]]; then
    (cd "ios/$module" && npm ci --ignore-scripts --no-audit --no-fund)
  fi
done
node ios/Courses/build.js "$KNOX_ROOT"
node --test ios/Courses/test.js
npm run build --prefix ios/Run
npm run build --prefix ios/Web
