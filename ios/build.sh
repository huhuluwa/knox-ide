#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "${1:-}" != --prepared ]]; then bash ios/prepare.sh; fi
mkdir -p dist
xcodebuild -version
xcodebuild -project ios/Knox.xcodeproj -scheme Knox -configuration Release -sdk iphoneos \
  -destination 'generic/platform=iOS' -derivedDataPath "$PWD/ios/build/Device" \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO build
app=ios/build/Device/Build/Products/Release-iphoneos/Knox.app
xcrun vtool -show-build "$app/Knox"
xcrun lipo "$app/Knox" -verify_arch arm64
python3 ios/Tests/package.py "$app" dist/Knox-1.0.3-iOS-arm64-unsigned.ipa
shasum -a 256 dist/*.ipa
