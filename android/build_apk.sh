#!/usr/bin/env bash
# Build APK Rekapin (WebView shell) tanpa Gradle (aapt2 + javac + d8 + zipalign + apksigner).
# Naikkan VERSION_CODE/VERSION_NAME setiap rilis update.
set -euo pipefail

SDK="${ANDROID_SDK:-/opt/android-sdk}"
BT="$SDK/build-tools"
PLATFORM="$SDK/android-35/android.jar"
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

APP_ID="id.sch.sman1bantarujeg.rekapin"
VERSION_CODE=3
VERSION_NAME="1.2.0"
BUILD="$ROOT/build/manual"
OUT_DIR="$ROOT/releases"
OUT="$OUT_DIR/rekapin-$VERSION_NAME.apk"

for bin in "$BT/aapt2" "$BT/d8" "$BT/zipalign" "$BT/apksigner" "$PLATFORM"; do
  if [ ! -e "$bin" ]; then
    echo "Missing: $bin (set ANDROID_SDK ke folder SDK Android)" >&2
    exit 1
  fi
done

rm -rf "$BUILD"
mkdir -p "$BUILD/gen" "$BUILD/classes" "$BUILD/dex" "$OUT_DIR"

echo "1/6 compile resources"
"$BT/aapt2" compile --dir app/src/main/res -o "$BUILD/res.zip"

echo "2/6 link resources + manifest"
sed "s|<manifest |<manifest package=\"$APP_ID\" |" app/src/main/AndroidManifest.xml > "$BUILD/AndroidManifest.xml"
"$BT/aapt2" link \
  -o "$BUILD/unsigned.apk" \
  -I "$PLATFORM" \
  --manifest "$BUILD/AndroidManifest.xml" \
  --java "$BUILD/gen" \
  --min-sdk-version 26 \
  --target-sdk-version 34 \
  --version-code "$VERSION_CODE" \
  --version-name "$VERSION_NAME" \
  --auto-add-overlay \
  "$BUILD/res.zip"

echo "3/6 compile Java"
find app/src/main/java "$BUILD/gen" -name "*.java" > "$BUILD/sources.txt"
javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options \
  -bootclasspath "$PLATFORM" -cp "$PLATFORM" \
  -d "$BUILD/classes" @"$BUILD/sources.txt"

echo "4/6 dex"
"$BT/d8" --release --lib "$PLATFORM" --min-api 26 \
  --output "$BUILD/dex" $(find "$BUILD/classes" -name "*.class")
(cd "$BUILD/dex" && zip -q -j "$BUILD/unsigned.apk" classes.dex)

echo "5/6 zipalign"
"$BT/zipalign" -f 4 "$BUILD/unsigned.apk" "$BUILD/aligned.apk"

echo "6/6 sign"
KEYSTORE_DIR="$ROOT/keystore"
KEYSTORE="$KEYSTORE_DIR/rekapin.jks"
KEY_ALIAS="rekapin"
KS_PASS="${KEYSTORE_PASSWORD:-rekapin-local}"
mkdir -p "$KEYSTORE_DIR"
chmod 700 "$KEYSTORE_DIR"
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair \
    -keystore "$KEYSTORE" -alias "$KEY_ALIAS" \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$KS_PASS" -keypass "$KS_PASS" \
    -dname "CN=Rekapin SMAN 1 Bantarujeg, OU=Sekolah, O=Bethari, L=Majalengka, ST=Jawa Barat, C=ID" >/dev/null 2>&1
  chmod 600 "$KEYSTORE"
fi
"$BT/apksigner" sign \
  --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" \
  --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
  --out "$OUT" "$BUILD/aligned.apk"

"$BT/apksigner" verify --verbose --print-certs "$OUT" | sed -n '1,8p'
"$BT/aapt2" dump badging "$OUT" | grep -E "^(package|sdkVersion|targetSdkVersion|application-label|launchable-activity)" || true
ls -lh "$OUT"
