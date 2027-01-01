#!/usr/bin/env bash
# Keep react/vendor/blitz-scriptc in sync with core's single source of truth.
# Override CORE_DIR / SCRIPTC_BIN for custom checkouts.
set -euo pipefail
REACT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CORE_DIR="${CORE_DIR:-/workspace/core}"
CORE_APP="$CORE_DIR/blitz-capi/examples/scriptc-app"
VENDOR="$REACT_ROOT/vendor/blitz-scriptc"

echo "=== Checking vendored Blitz DOM layer against core ==="
MODULES=(
  abort.ts blob.ts canvas2d.ts css-utils.ts dataset.ts dom.ts
  event-base.ts events.ts fetch-native.ts fetch.ts file-reader.ts
  files.ts form-data.ts history.ts layout-hub.ts mutations.ts
  navigator.ts observers.ts selector.ts shadow-dom.ts storage.ts
  blitz.d.ts
)
for f in "${MODULES[@]}"; do
  if ! cmp -s "$CORE_APP/$f" "$VENDOR/$f"; then
    echo "MISMATCH: vendor/blitz-scriptc/$f differs from core ($CORE_APP/$f)" >&2
    exit 1
  fi
done

python3 - "$CORE_APP/ffi.json" "$VENDOR/ffi.json" "$VENDOR" "$CORE_DIR" <<'PY'
import json, os, sys
core_path, vendor_path, vendor_dir, core_dir = sys.argv[1:5]
core = json.load(open(core_path))
vendor = json.load(open(vendor_path))
for key in ("ffi_format", "functions", "system_libraries"):
    if core[key] != vendor[key]:
        print(f"MISMATCH: ffi.json '{key}' differs from core", file=sys.stderr)
        sys.exit(1)
expected_lib = os.path.realpath(os.path.join(core_dir, "target/release/libblitz_capi.a"))
for lib in vendor["libraries"]:
    if os.path.realpath(os.path.join(vendor_dir, lib)) != expected_lib:
        print(f"MISMATCH: ffi.json libraries entry '{lib}' does not resolve to {expected_lib}", file=sys.stderr)
        sys.exit(1)
PY

SC="${SCRIPTC_BIN:-scriptc}"
if command -v "$SC" >/dev/null 2>&1 && [[ -f "$CORE_DIR/target/release/libblitz_capi.a" ]]; then
  WORK="$(mktemp -d /tmp/blitzts-vendor-verify-XXXXXX)"
  trap 'rm -rf "$WORK"' EXIT
  echo "=== Building and running examples/counter.ts against vendored ABI ==="
  "$SC" build "$REACT_ROOT/examples/counter.ts" --ffi "$VENDOR/ffi.json" --strip -o "$WORK/counter" 2>/dev/null
  OUT="$("$WORK/counter")"
  echo "$OUT" | grep -q "Count = 0"
  echo "$OUT" | grep -q "Count = 1"
  echo "=== Packing with default self-extract launcher and running ==="
  node --input-type=module - "$WORK/counter" "$WORK/counter-packed" "$REACT_ROOT/tools/vite-native-codemod/self-extract.mjs" <<'JS'
import fs from "node:fs";
const [raw, packed, mod] = process.argv.slice(2);
const { packSelfExtract, parseTrailer, TRAILER_SIZE } = await import(mod);
const info = packSelfExtract({ binaryPath: raw, outPath: packed });
const buf = fs.readFileSync(packed);
const tr = parseTrailer(buf.subarray(buf.length - TRAILER_SIZE));
if (!tr || tr.originalSize !== info.originalSize || tr.sha256 !== info.cacheKey) {
  throw new Error("invalid self-extract trailer");
}
if (info.size >= info.originalSize) throw new Error("packed executable is not smaller");
console.log(`Self-extract pack: ${info.size} bytes (from ${info.originalSize}, ${info.algorithm})`);
JS
  OUT="$(XDG_CACHE_HOME="$WORK/cache" "$WORK/counter-packed")"
  echo "$OUT" | grep -q "Count = 0"
  echo "$OUT" | grep -q "Count = 1"
  OUT="$(XDG_CACHE_HOME="$WORK/cache" "$WORK/counter-packed")"
  echo "$OUT" | grep -q "Count = 1"
  echo "VENDOR DOM ABI OK (including live counter interaction and self-extract pack)"
else
  echo "VENDOR DOM ABI OK (source sync; set SCRIPTC_BIN and build core lib for live run)"
fi
