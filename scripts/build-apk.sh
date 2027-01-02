#!/usr/bin/env bash
set -euo pipefail

VERSION_NAME="${1:-1.0.0}"
VERSION_CODE="${2:-1}"

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ANDROID_SDK="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="${ANDROID_SDK}/build-tools/35.0.0"
PLATFORM_JAR="${ANDROID_SDK}/platforms/android-35/android.jar"
KEYSTORE_ENV_FILE="${HOME}/.herkul-keystore.env"
if [ -z "${HERKUL_STORE_PASS:-}" ] || [ -z "${HERKUL_KEY_PASS:-}" ]; then
  if [ -f "${KEYSTORE_ENV_FILE}" ]; then
    # shellcheck disable=SC1090
    source "${KEYSTORE_ENV_FILE}"
  fi
fi

KEYSTORE="${HERKUL_KEYSTORE_PATH:-${HOME}/.herkul-keys/herkul-release.keystore}"
STORE_PASS="${HERKUL_STORE_PASS:?Set HERKUL_STORE_PASS (or define in ~/.herkul-keystore.env)}"
KEY_ALIAS="${HERKUL_KEY_ALIAS:-herkul}"
KEY_PASS="${HERKUL_KEY_PASS:?Set HERKUL_KEY_PASS (or define in ~/.herkul-keystore.env)}"

BUILD_DIR="${ROOT_DIR}/android-build-tmp"
OUT_DIR="${ROOT_DIR}/releases"
OUT_APK="${OUT_DIR}/herkul-finans-v${VERSION_NAME}.apk"

echo "==> Building web bundle for v${VERSION_NAME} (code ${VERSION_CODE})..."
cd "${ROOT_DIR}"
npm run build

rm -rf "${BUILD_DIR}"
mkdir -p "${BUILD_DIR}/compiled_res" "${BUILD_DIR}/gen" "${BUILD_DIR}/classes" "${BUILD_DIR}/dex" "${BUILD_DIR}/assets/www" "${OUT_DIR}"

cp -r "${ROOT_DIR}/dist/"* "${BUILD_DIR}/assets/www/"

sed \
  -e "s/__VERSION_CODE__/${VERSION_CODE}/g" \
  -e "s/__VERSION_NAME__/${VERSION_NAME}/g" \
  "${ROOT_DIR}/android-native/AndroidManifest.xml" > "${BUILD_DIR}/AndroidManifest.xml"

echo "==> Compiling Android resources with aapt2..."
"${BUILD_TOOLS}/aapt2" compile --dir "${ROOT_DIR}/android-native/res" -o "${BUILD_DIR}/compiled_res/res.zip"

echo "==> Linking resources & assets..."
"${BUILD_TOOLS}/aapt2" link \
  -o "${BUILD_DIR}/unsigned.apk" \
  -I "${PLATFORM_JAR}" \
  --manifest "${BUILD_DIR}/AndroidManifest.xml" \
  --java "${BUILD_DIR}/gen" \
  -A "${BUILD_DIR}/assets" \
  "${BUILD_DIR}/compiled_res/res.zip"

echo "==> Compiling Java sources..."
javac -source 11 -target 11 \
  -classpath "${PLATFORM_JAR}" \
  -d "${BUILD_DIR}/classes" \
  $(find "${ROOT_DIR}/android-native/src" -name "*.java") \
  $(find "${BUILD_DIR}/gen" -name "*.java")

echo "==> Converting bytecode to DEX with d8..."
"${BUILD_TOOLS}/d8" \
  --lib "${PLATFORM_JAR}" \
  --min-api 26 \
  --output "${BUILD_DIR}/dex" \
  $(find "${BUILD_DIR}/classes" -name "*.class")

echo "==> Packaging classes.dex into APK..."
cp "${BUILD_DIR}/unsigned.apk" "${BUILD_DIR}/packaged.apk"
(cd "${BUILD_DIR}/dex" && zip -q -u "${BUILD_DIR}/packaged.apk" classes.dex)

echo "==> Aligning APK..."
"${BUILD_TOOLS}/zipalign" -f -p 4 "${BUILD_DIR}/packaged.apk" "${BUILD_DIR}/aligned.apk"

if [ ! -f "${KEYSTORE}" ]; then
  echo "==> Keystore not found, generating temporary signing key..."
  mkdir -p "$(dirname "${KEYSTORE}")"
  keytool -genkeypair -v -keystore "${KEYSTORE}" -alias "${KEY_ALIAS}" \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "${STORE_PASS}" -keypass "${KEY_PASS}" \
    -dname "CN=Herkul Finans, OU=Mobile, O=HerkulFinans, L=Istanbul, ST=Istanbul, C=TR"
fi

echo "==> Signing APK..."
"${BUILD_TOOLS}/apksigner" sign \
  --ks "${KEYSTORE}" \
  --ks-key-alias "${KEY_ALIAS}" \
  --ks-pass "pass:${STORE_PASS}" \
  --key-pass "pass:${KEY_PASS}" \
  --out "${OUT_APK}" \
  "${BUILD_DIR}/aligned.apk"

"${BUILD_TOOLS}/apksigner" verify --verbose "${OUT_APK}" | head -n 5
rm -rf "${BUILD_DIR}"

ls -lh "${OUT_APK}"
echo "==> Done! APK ready at ${OUT_APK}"
