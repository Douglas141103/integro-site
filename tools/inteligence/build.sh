#!/bin/bash
set -euo pipefail
export PATH="$PWD/sdk/android-15:$PATH"
android="$PWD/sdk/android-35/android.jar"
mkdir -p dist build/{classes,dex} app/res/drawable-xxxhdpi
rm -f build/classes.zip
java -jar sdk/ecj.jar -source 1.8 -target 1.8 -proc:none -bootclasspath "$android:$PWD/sdk/android-15/core-lambda-stubs.jar" -d build/classes app/Inteligence.java
(cd build/classes;zip -q -r ../classes.zip .)
d8 --lib "$android" --min-api 26 --output build/dex build/classes.zip
aapt package -f -M app/AndroidManifest.xml -I "$android" -S app/res -A web -F build/base.apk
(cd build/dex;zip -q ../base.apk classes.dex)
zipalign -p -f 4 build/base.apk build/aligned.apk
out="dist/Integro-Intelligence-1.5.5.apk"
apksigner sign --ks private/integro.p12 --ks-pass file:private/pass --out "$out" build/aligned.apk
apksigner verify --verbose "$out"
aapt dump badging "$out" | head -16 || true
sha256sum "$out"
