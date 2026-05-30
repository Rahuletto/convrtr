#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# Recover if a previous bad install left assets/wasm as a file
if [[ -f assets/wasm ]]; then
  rm -f assets/wasm
fi

# Let's inspect the files in assets/ - there is no copy command for pandoc here.
# So the bundler creates it dynamically when resolving `import("./pandoc.wasm")` in pandoc-wasm.
# By replacing the import inside ensurePandoc with a custom fetch loader, we prevent the bundler from bundling and outputting the pandoc wasm file entirely!
mkdir -p assets/ffmpeg assets/qpdf assets/pdfjs assets/wasm assets/magick assets/sql-js

cp node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.js \
  assets/ffmpeg/

cp node_modules/@ffmpeg/ffmpeg/dist/esm/worker.js \
  node_modules/@ffmpeg/ffmpeg/dist/esm/const.js \
  node_modules/@ffmpeg/ffmpeg/dist/esm/errors.js \
  assets/ffmpeg/

cp node_modules/@neslinesli93/qpdf-wasm/dist/qpdf.wasm assets/qpdf/

cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs assets/pdfjs/

cp \
  node_modules/@jsquash/png/codec/pkg/squoosh_png_bg.wasm \
  node_modules/@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm \
  node_modules/@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm \
  node_modules/@jsquash/webp/codec/dec/webp_dec.wasm \
  node_modules/@jsquash/webp/codec/enc/webp_enc.wasm \
  node_modules/@jsquash/webp/codec/enc/webp_enc_simd.wasm \
  node_modules/@jsquash/avif/codec/dec/avif_dec.wasm \
  node_modules/@jsquash/avif/codec/enc/avif_enc.wasm \
  node_modules/@jsquash/avif/codec/enc/avif_enc_mt.wasm \
  node_modules/@jsquash/jxl/codec/dec/jxl_dec.wasm \
  node_modules/@jsquash/jxl/codec/enc/jxl_enc.wasm \
  node_modules/@jsquash/jxl/codec/enc/jxl_enc_mt.wasm \
  node_modules/@jsquash/jxl/codec/enc/jxl_enc_mt_simd.wasm \
  node_modules/@jsquash/oxipng/codec/pkg/squoosh_oxipng_bg.wasm \
  node_modules/@jsquash/resize/lib/resize/pkg/squoosh_resize_bg.wasm \
  node_modules/@jsquash/resize/lib/magic-kernel/pkg/jsquash_magic_kernel_bg.wasm \
  assets/wasm/

cp node_modules/@resvg/resvg-wasm/index_bg.wasm assets/wasm/resvg_bg.wasm

cp node_modules/@imagemagick/magick-wasm/dist/magick.wasm assets/magick/

cp node_modules/libarchive.js/dist/worker-bundle.js assets/libarchive-worker.js
cp node_modules/libarchive.js/dist/libarchive.wasm assets/libarchive.wasm

cp node_modules/sql.js/dist/sql-wasm.wasm \
  node_modules/sql.js/dist/sql-wasm-browser.wasm \
  assets/sql-js/

echo "WASM assets copied to assets/"
