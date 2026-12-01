#!/usr/bin/env bash
set -euo pipefail
# SDK Platform 35, Build Tools 35; signing identity supplied privately by the maintainer.
cd "$(dirname "$0")"
: "${ANDROID_JAR:?Set ANDROID_JAR to platform 35 android.jar}"
: "${BUILD_TOOLS:?Set BUILD_TOOLS to SDK Build Tools 35}"
: "${INTEGRO_KEYSTORE:?Set the release keystore location}"
: "${INTEGRO_PASS_FILE:?Set the private password file}"
: "${APK_OUTPUT:?Set the absolute output filename}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/classes" "$work/dex" "$work/generated"
python3 preparar_web.py "$work/assets"
"$BUILD_TOOLS/aapt2" compile --dir res -o "$work/res.zip"
"$BUILD_TOOLS/aapt2" link -o "$work/base.apk" -I "$ANDROID_JAR" -A "$work/assets" --manifest AndroidManifest.xml --java "$work/generated" "$work/res.zip"
find src "$work/generated" -name '*.java' > "$work/sources"
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -source 8 -target 8 -bootclasspath "$ANDROID_JAR:$BUILD_TOOLS/core-lambda-stubs.jar" -d "$work/classes" @"$work/sources"
(cd "$work/classes" && zip -qr "$work/classes.jar" .)
"$BUILD_TOOLS/d8" --min-api 26 --lib "$ANDROID_JAR" --output "$work/dex" "$work/classes.jar"
(cd "$work/dex" && zip -q -0 "$work/base.apk" classes.dex)
"$BUILD_TOOLS/zipalign" -f -p 4 "$work/base.apk" "$work/align.apk"
"$BUILD_TOOLS/apksigner" sign --ks "$INTEGRO_KEYSTORE" --ks-key-alias painel --ks-pass "file:$INTEGRO_PASS_FILE" --v4-signing-enabled false --out "$APK_OUTPUT" "$work/align.apk"
"$BUILD_TOOLS/apksigner" verify --verbose --print-certs "$APK_OUTPUT"
