#!/bin/sh
set -e

VERSION="$(node -p 'require("./package.json").nsisLspVersion')"
OUTPUT="NSIS.novaextension/Server/nsis-lsp"
STAGING="$(mktemp -d)"
trap 'rm -rf "$STAGING"' EXIT

for ARCH in arm64 x64; do
  mkdir "$STAGING/$ARCH"
  TARBALL="$(npm pack "@nsis/lsp-darwin-$ARCH@$VERSION" --silent --pack-destination "$STAGING")"
  tar -xzf "$STAGING/$TARBALL" -C "$STAGING/$ARCH"
done

mkdir -p "$(dirname "$OUTPUT")"
lipo -create "$STAGING/arm64/package/nsis-lsp" "$STAGING/x64/package/nsis-lsp" -output "$OUTPUT"
chmod 755 "$OUTPUT"
codesign -s - -f "$OUTPUT"

echo "Built $OUTPUT ($VERSION)"
