#!/bin/bash
set -euo pipefail
umask 077
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
script="$(cd "$(dirname "$0")" && pwd)/strata.py"
cd "$1"
shift
[[ "$(uname -sm)" == "Darwin arm64" ]] || { echo '请在 Apple Silicon Mac 启动 Strata。'; exit 1; }
echo '正在校验 Strata 组件…'
digest="$(shasum -a 256 组件.sha256 | cut -d' ' -f1)"
[[ "$digest" == 4ad53e61261720ea6353edd9f7f5db631acd5fad40c16cc21f0c77a2ccb45e66 ]] || { echo 'Strata 校验清单不匹配。'; exit 1; }
shasum -a 256 --quiet -c 组件.sha256
mkdir -p state
exec /usr/bin/env -i PATH="$PATH" HOME="$PWD/state" LANG=en_US.UTF-8 STRATA_HOME="$PWD/state" \
  "$PWD/control/python/bin/python3.12" -I -B "$script" "$@"
