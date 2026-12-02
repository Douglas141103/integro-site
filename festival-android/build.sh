#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
out="${APK_OUTPUT:-$PWD/out}"
mkdir -p "$out"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:?}}"
platform="$sdk/platforms/android-35/android.jar"
bt="$sdk/build-tools/35.0.0"
test -f "$platform"
mkdir -p "$work/classes" "$work/dex"
javac --release 8 -classpath "$platform" -d "$work/classes" FestivalActivity.java
jar cf "$work/classes.jar" -C "$work/classes" .
"$bt/d8" --min-api 24 --lib "$platform" --output "$work/dex" "$work/classes.jar"
"$bt/aapt2" compile --dir res -o "$work/resources.zip"
# The temporary event uses one certificate for both distinct package IDs.
pass=$(openssl rand -hex 24)
export FESTIVAL_KEY_PASS="$pass"
keytool -genkeypair -keystore "$work/event.p12" -storetype PKCS12 -storepass:env FESTIVAL_KEY_PASS -alias festival -keyalg RSA -keysize 3072 -dname 'CN=Festival Etelvina 2026' -validity 3650
for app in caixa admin; do
  title='Festival · Caixa'
  file='Festival-Caixa.apk'
  if [[ $app = admin ]]; then title='Festival · Administração'; file='Festival-Administrador.apk'; fi
  cat > "$work/AndroidManifest.xml" <<MANIFEST
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="br.edu.etelvina.festival.$app" android:versionCode="2" android:versionName="1.1">
<uses-sdk android:minSdkVersion="24" android:targetSdkVersion="34"/>
<uses-permission android:name="android.permission.INTERNET"/>
<uses-permission android:name="android.permission.CAMERA"/>
<uses-feature android:name="android.hardware.camera" android:required="false"/>
<uses-feature android:name="android.hardware.camera.autofocus" android:required="false"/>
<application android:label="$title" android:icon="@drawable/festival" android:allowBackup="false" android:usesCleartextTraffic="false" android:theme="@android:style/Theme.Material.Light.NoActionBar">
<activity android:name="br.edu.etelvina.festival.FestivalActivity" android:exported="true" android:windowSoftInputMode="adjustResize"><intent-filter><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent-filter></activity>
</application></manifest>
MANIFEST
  "$bt/aapt2" link -o "$work/base.apk" -I "$platform" --manifest "$work/AndroidManifest.xml" "$work/resources.zip"
  (cd "$work/dex" && zip -q "$work/base.apk" classes.dex)
  "$bt/zipalign" -f 4 "$work/base.apk" "$work/aligned.apk"
  "$bt/apksigner" sign --ks "$work/event.p12" --ks-pass env:FESTIVAL_KEY_PASS --out "$out/$file" "$work/aligned.apk"
  "$bt/apksigner" verify --verbose --print-certs "$out/$file"
  "$bt/aapt" dump badging "$out/$file" | head -10 || true
done
