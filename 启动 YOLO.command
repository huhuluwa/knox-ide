#!/bin/bash
set -eu
cd "$(dirname "$0")"
for candidate in "../Knox IDE.app" "./Knox IDE.app" "$HOME/Applications/Knox IDE.app" "/Applications/Knox IDE.app"; do
  if [[ -x "$candidate/Contents/MacOS/Knox" ]]; then app="$candidate";break;fi
done
[[ -n "${app:-}" ]] || { echo '请将此文件放在 1.0 或更新版砺石应用旁。';exit 1; }
echo 'YOLO 独立窗口将信任打开的项目并自动批准砺石任务。只打开可信目录。'
export KNOX_YOLO=1
profile="$HOME/Library/Application Support/Knox-YOLO"
exec "$app/Contents/MacOS/Knox" --user-data-dir "$profile" --extensions-dir "$profile/extensions" --disable-workspace-trust --new-window "$@"
