#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="$PWD/dist/Simulator"
mkdir -p "$out"
export KNOX_SIM_SDK=$(xcrun --sdk iphonesimulator --show-sdk-version)
device=$(xcrun simctl list devices available -j | python3 -c '
import sys,json,re,os
devices=json.load(sys.stdin)["devices"]
items=[(tuple(map(int,re.findall(r"\d+",key))),x["name"],x["udid"]) for key,ls in devices.items() if ".iOS-" in key for x in ls if "iPad" in x["name"] and x["isAvailable"]]
sdk=tuple(map(int,os.environ["KNOX_SIM_SDK"].split(".")))
compatible=[t for t in items if (16,) <= t[0][:2] <= sdk[:2]]
print(max(compatible or items)[2])')
echo "Using iPad simulator $device against $KNOX_SIM_SDK"
xcrun simctl boot "$device" || xcrun simctl bootstatus "$device" -b
xcodebuild -quiet -project ios/Knox.xcodeproj -scheme Knox -configuration Debug \
  -sdk iphonesimulator -destination "platform=iOS Simulator,id=$device" \
  -derivedDataPath "$PWD/ios/build/Sim" build
app=ios/build/Sim/Build/Products/Debug-iphonesimulator/Knox.app
bundle=app.knoxide.ipad
xcrun simctl bootstatus "$device" -b
if xcrun simctl get_app_container "$device" "$bundle" data >/dev/null 2>&1; then
  echo "Use a fresh simulator. Knox is already installed on this simulator." >&2
  exit 1
fi
xcrun simctl install "$device" "$app"
docs="$(xcrun simctl get_app_container "$device" "$bundle" data)/Documents"
function verify_stage() {
  SIMCTL_CHILD_KNOX_TEST="$1" xcrun simctl launch "$device" "$bundle"
  for i in {1..90}; do
    if [[ -e "$docs/$2" ]]; then cat "$docs/$2"; echo; return 0; fi
    if [[ -e "$docs/test-error.txt" ]]; then cat "$docs/test-error.txt"; cp "$docs/test-error.txt" "$out/"; break; fi
    sleep 1
  done
  xcrun simctl io "$device" screenshot "$out/error.png" || true
  xcrun simctl spawn "$device" log show --last 3m --style compact --predicate 'process == "Knox"' | tail -80 || true
  exit 1
}
verify_stage write written.ok
xcrun simctl terminate "$device" "$bundle"
verify_stage read reopened.ok
sleep 1
xcrun simctl io "$device" screenshot "$out/Knox-iPad.png"
cp "$docs/reopened.ok" "$out/results.json"
python3 -c 'import pathlib,sys; assert (pathlib.Path(sys.argv[1])/"回读验证"/"第一课.js").read_text()=="""console.log("砺石 42")
"""' "$docs"
echo "Verified file in Documents after relaunch."

