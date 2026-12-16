#!/bin/bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
base="$HOME/Documents/Knox/本地模型"
[[ -f "$base/weights.json" ]] || base="$here/../本地模型"
if [[ ! -f "$base/weights.json" ]]; then
  echo '未找到已部署的 Strata 模型。请检查 ~/Documents/Knox/本地模型。需要重建时参阅「构建与依赖.md」。'
  exit 1
fi
for script in "$here/extension/strata.sh" "$HOME/Applications/Knox IDE.app/Contents/Resources/app/extensions/knox/strata.sh" "/Applications/Knox IDE.app/Contents/Resources/app/extensions/knox/strata.sh"; do
  if [[ -f "$script" ]]; then exec /bin/bash "$script" "$base" "$@"; fi
done
echo '请先将 Knox IDE 安装到应用程序目录。'
exit 1
