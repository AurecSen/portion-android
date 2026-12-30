#!/usr/bin/env bash
set -euo pipefail
sdk="${ANDROID_HOME:?Use a local Android SDK}"
bt="$(find "$sdk/build-tools" -mindepth 1 -maxdepth 1 -type d -name '[0-9]*' | sort -V | tail -1)"
platform="$(find "$sdk/platforms" -name android.jar | sort -V | tail -1)"
test -f "$platform"
out="$(mktemp -d)"
mkdir -p "$out"/{java,classes,assets,dex}
cp Setbook-preview.html "$out/assets/"
"$bt/aapt2" compile --dir res -o "$out/res.zip"
"$bt/aapt2" link -I "$platform" --manifest AndroidManifest.xml -A "$out/assets" --java "$out/java" -o "$out/base.apk" "$out/res.zip"
javac -source 8 -target 8 -encoding UTF-8 -classpath "$platform" -d "$out/classes" java/*.java "$out/java/app/setbook/preview/R.java"
jar cf "$out/code.jar" -C "$out/classes" .
"$bt/d8" --lib "$platform" --min-api 28 --output "$out/dex" "$out/code.jar"
(cd "$out/dex" && zip -q "$out/base.apk" classes.dex)
"$bt/zipalign" -f 4 "$out/base.apk" "$out/aligned.apk"
pass="$(openssl rand -hex 16)"
export pass
keytool -genkeypair -keystore "$out/test.p12" -storetype PKCS12 -storepass:env pass -keypass:env pass -keyalg RSA -keysize 2048 -validity 500 -alias preview -dname 'CN=Setbook Preview'
"$bt/apksigner" sign --ks "$out/test.p12" --ks-pass env:pass --ks-key-alias preview --out Setbook-preview.apk "$out/aligned.apk"
"$bt/apksigner" verify --verbose --print-certs Setbook-preview.apk
"$bt/aapt2" dump badging Setbook-preview.apk | grep "^package: name='app.setbook.preview'"
unzip -p Setbook-preview.apk assets/Setbook-preview.html | cmp - Setbook-preview.html
sha256sum Setbook-preview.apk
