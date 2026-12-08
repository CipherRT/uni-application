#!/usr/bin/env bash
# Runs after `npx cap add android`: puts in the Tora icon, the dark status bar colours and a fixed signing key.
set -euo pipefail
RES=android/app/src/main/res
# Use the pixel-art PNG icons instead of Capacitor's adaptive placeholder
rm -rf "$RES/mipmap-anydpi-v26"
cp -R android-extras/res/. "$RES/"
# Same debug key on every build, so a new APK installs over the old one and keeps your ticks
mkdir -p "$HOME/.android"
cp android-extras/debug.keystore "$HOME/.android/debug.keystore"
# Dark blue bars around the app
mkdir -p "$RES/values"
cat > "$RES/values/colors.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#0A1633</color>
    <color name="colorPrimaryDark">#0A1633</color>
    <color name="colorAccent">#8FE3CF</color>
</resources>
XML
