#!/usr/bin/env bash
set -euo pipefail

APP_NAME="Health Mate"
BUNDLE_DIR="build/${APP_NAME}.app"
DMG_STAGING="build/dmg-staging"
OUT_DMG="build/HealthMate-macOS.dmg"

rm -rf build
mkdir -p "${BUNDLE_DIR}/Contents/MacOS" "${BUNDLE_DIR}/Contents/Resources" "${DMG_STAGING}"

echo "Compiling universal binary (arm64 + x86_64)..."
xcrun swiftc -O -target arm64-apple-macos11.0 -framework AppKit -framework WebKit main.swift -o build/HealthMate-arm64
xcrun swiftc -O -target x86_64-apple-macos11.0 -framework AppKit -framework WebKit main.swift -o build/HealthMate-x86_64
lipo -create -output "${BUNDLE_DIR}/Contents/MacOS/HealthMate" build/HealthMate-arm64 build/HealthMate-x86_64
chmod +x "${BUNDLE_DIR}/Contents/MacOS/HealthMate"

cp Info.plist "${BUNDLE_DIR}/Contents/Info.plist"

echo "Generating app icon..."
xcrun swift make-icon.swift build/AppIcon.iconset
iconutil -c icns build/AppIcon.iconset -o "${BUNDLE_DIR}/Contents/Resources/AppIcon.icns"

echo "Ad-hoc signing app bundle..."
codesign --force --deep --sign - "${BUNDLE_DIR}"

echo "Packaging DMG..."
cp -R "${BUNDLE_DIR}" "${DMG_STAGING}/"
ln -s /Applications "${DMG_STAGING}/Applications"
hdiutil create -volname "${APP_NAME}" -srcfolder "${DMG_STAGING}" -ov -format UDZO "${OUT_DMG}"

ls -lh "${OUT_DMG}"
