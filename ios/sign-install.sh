#!/usr/bin/env bash
# macOS + Xcode, signed in to an Apple development team, with a paired device.
# Run with --build-only to leave the signed IPA on this Mac without installing.
set -euo pipefail
usage() {
    printf '%s\n' 'Usage: bash ios/sign-install.sh TEAM_ID BUNDLE_ID DEVICE_UDID [--build-only]' \
       'Get DEVICE_UDID in Xcode → Window → Devices and Simulators.' >&2
    exit 2
}
[[ $# -eq 3 || ( $# -eq 4 && $4 == --build-only ) ]] || usage
team=$1
bundle=$2
device=$3
[[ $team =~ ^[A-Z0-9]{10}$ ]] || usage
[[ $bundle =~ ^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$ ]] || usage
[[ $device =~ ^[a-fA-F0-9][a-fA-F0-9-]{15,50}$ ]] || usage
if [[ $(uname -s) != Darwin ]] || ! xcrun --find xcodebuild >/dev/null 2>&1; then
    echo 'Use a Mac with the full Xcode selected under Settings → Locations → Command Line Tools.' >&2
    exit 1
fi
root=$(cd "$(dirname "$0")" && pwd)
cd "$root/.."
if [[ -f "$root/prepare.sh" ]]; then
    bash "$root/prepare.sh"
fi
if [[ ! -f "$root/Resources/Web/index.html" || ! -f "$root/Resources/Assets.xcassets/AppIcon.appiconset/Contents.json" ]]; then
    echo 'Missing web resources or AppIcon. Check ios/prepare.sh.' >&2
    exit 1
fi

umask 077
out="$root/build"
mkdir -p "$out"
stage=$(mktemp -d "$out/.sign-XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
xcodebuild -project "$root/Knox.xcodeproj" -scheme Knox -configuration Release \
    -sdk iphoneos -destination "platform=iOS,id=$device" -derivedDataPath "$out/Signed" \
    -allowProvisioningUpdates -allowProvisioningDeviceRegistration \
    "DEVELOPMENT_TEAM=$team" "PRODUCT_BUNDLE_IDENTIFIER=$bundle" \
    CODE_SIGN_STYLE=Automatic CODE_SIGNING_ALLOWED=YES CODE_SIGNING_REQUIRED=YES \
    "CODE_SIGN_IDENTITY=Apple Development" build

app="$out/Signed/Build/Products/Release-iphoneos/Knox.app"
[[ -x "$app/Knox" && -s "$app/embedded.mobileprovision" && -s "$app/Web/index.html" ]] || {
    echo 'Signed binary, provisioning profile or web entry point missing.' >&2
    exit 1
}
codesign --verify --strict --deep "$app"
if [[ $(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$app/Info.plist") != "$bundle" ]]; then
    echo 'The signed app has an unexpected bundle ID.' >&2
    exit 1
fi
# This project contains only an Objective-C executable and resources.
# Preserve the development profile and Xcode-generated signature as built.
mkdir "$stage/Payload"
ditto "$app" "$stage/Payload/Knox.app"
ditto -c -k --norsrc --keepParent "$stage/Payload" "$stage/Knox-development.ipa"
unzip -tq "$stage/Knox-development.ipa"
mv -f "$stage/Knox-development.ipa" "$out/Knox-development.ipa"
printf 'Signed development IPA: %s\n' "$out/Knox-development.ipa"
[[ ${4:-} == --build-only ]] && exit 0

if xcrun --find devicectl >/dev/null 2>&1 && xcrun devicectl device install app --device "$device" "$app"; then
    printf 'Installed %s. Open Knox IDE on the device.\n' "$bundle"
elif command -v ios-deploy >/dev/null 2>&1; then
    # Compatibility with devices still running iOS 16.
    ios-deploy --id "$device" --bundle "$app" --no-wifi
else
    echo 'Installation failed. Unlock the paired device and enable Developer Mode.' >&2
    echo 'Use Xcode → Window → Devices and Simulators to install the signed IPA.' >&2
    exit 1
fi
