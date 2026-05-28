/**
 * Universal raster image encoder.
 */

import type { RasterIR } from "@/lib/convert/ir";
import { rasterToImageData } from "@/lib/convert/ir";
import type { FormatSpec } from "@/lib/convert/formats";
import {
  ensureAvifEnc,
  ensureJpegEnc,
  ensureJxlEnc,
  ensurePngEnc,
  ensureWebpEnc,
} from "@/lib/wasm/jsquash";
import { encodeRasterToGif } from "@/lib/wasm/ffmpegRaster";
import {
  encodeBmp24,
  encodeIcoFromRaster,
  encodePngLossless as encodePngWithOxipng,
} from "@/lib/wasm/raster";

async function encodeJpegBest(raster: RasterIR, quality = 90): Promise<Uint8Array> {
  await ensureJpegEnc();
  const { default: encode } = await import("@jsquash/jpeg/encode");
  const ab = await encode(rasterToImageData(raster), {
    quality,
    chroma_subsample: 1,
    progressive: true,
    optimize_coding: true,
  });
  return new Uint8Array(ab);
}

async function encodePngLossless(raster: RasterIR): Promise<Uint8Array> {
  await ensurePngEnc();
  const { default: encode } = await import("@jsquash/png/encode");
  const ab = await encode(rasterToImageData(raster));
  return new Uint8Array(ab);
}

async function encodeWebpLossless(raster: RasterIR, quality = 90): Promise<Uint8Array> {
  await ensureWebpEnc();
  const { default: encode } = await import("@jsquash/webp/encode");
  const ab = await encode(rasterToImageData(raster), {
    lossless: quality === 100 ? 1 : 0,
    quality,
    method: 6,
    exact: 1,
  });
  return new Uint8Array(ab);
}

async function encodeAvifLossless(raster: RasterIR, quality = 90): Promise<Uint8Array> {
  await ensureAvifEnc();
  const { default: encode } = await import("@jsquash/avif/encode");
  const ab = await encode(rasterToImageData(raster), {
    quality,
    qualityAlpha: quality,
    speed: 4,
    chromaDeltaQ: false,
    subsample: 3,
  });
  return new Uint8Array(ab);
}

async function encodeJxl(raster: RasterIR, quality = 90): Promise<Uint8Array> {
  await ensureJxlEnc();
  const { default: encode } = await import("@jsquash/jxl/encode");
  const ab = await encode(rasterToImageData(raster), {
    quality,
  });
  return new Uint8Array(ab);
}

function encodePpmP6(raster: RasterIR): Uint8Array {
  const { width, height, data } = raster;
  const header = `P6\n${width} ${height}\n255\n`;
  const headerBytes = new TextEncoder().encode(header);
  const bodyBytes = new Uint8Array(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    const srcIdx = i * 4;
    const destIdx = i * 3;
    bodyBytes[destIdx] = data[srcIdx];
    bodyBytes[destIdx + 1] = data[srcIdx + 1];
    bodyBytes[destIdx + 2] = data[srcIdx + 2];
  }
  const out = new Uint8Array(headerBytes.length + bodyBytes.length);
  out.set(headerBytes, 0);
  out.set(bodyBytes, headerBytes.length);
  return out;
}

function encodePgmP5(raster: RasterIR): Uint8Array {
  const { width, height, data } = raster;
  const header = `P5\n${width} ${height}\n255\n`;
  const headerBytes = new TextEncoder().encode(header);
  const bodyBytes = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const srcIdx = i * 4;
    const r = data[srcIdx];
    const g = data[srcIdx + 1];
    const b = data[srcIdx + 2];
    bodyBytes[i] = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
  }
  const out = new Uint8Array(headerBytes.length + bodyBytes.length);
  out.set(headerBytes, 0);
  out.set(bodyBytes, headerBytes.length);
  return out;
}

function encodePbmP4(raster: RasterIR): Uint8Array {
  const { width, height, data } = raster;
  const header = `P4\n${width} ${height}\n`;
  const headerBytes = new TextEncoder().encode(header);
  const bodyLength = Math.ceil((width * height) / 8);
  const bodyBytes = new Uint8Array(bodyLength);
  for (let i = 0; i < width * height; i++) {
    const srcIdx = i * 4;
    const r = data[srcIdx];
    const g = data[srcIdx + 1];
    const b = data[srcIdx + 2];
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const bit = luma < 128 ? 1 : 0;
    const byteIdx = Math.floor(i / 8);
    const bitIdx = 7 - (i % 8);
    bodyBytes[byteIdx] |= bit << bitIdx;
  }
  const out = new Uint8Array(headerBytes.length + bodyBytes.length);
  out.set(headerBytes, 0);
  out.set(bodyBytes, headerBytes.length);
  return out;
}

function encodePgx(raster: RasterIR): Uint8Array {
  const { width, height, data } = raster;
  const header = `PG ML + 8 ${width} ${height}\n`;
  const headerBytes = new TextEncoder().encode(header);
  const bodyBytes = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const srcIdx = i * 4;
    const r = data[srcIdx];
    const g = data[srcIdx + 1];
    const b = data[srcIdx + 2];
    bodyBytes[i] = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
  }
  const out = new Uint8Array(headerBytes.length + bodyBytes.length);
  out.set(headerBytes, 0);
  out.set(bodyBytes, headerBytes.length);
  return out;
}

export async function encodeImage(
  raster: RasterIR,
  target: FormatSpec,
  options?: { quality?: number },
): Promise<{ bytes: Uint8Array; mime: string }> {
  const q = options?.quality ?? 90;
  switch (target.id) {
    case "jpg":
      return { bytes: await encodeJpegBest(raster, q), mime: "image/jpeg" };
    case "png":
      return { bytes: await encodePngLossless(raster), mime: "image/png" };
    case "webp":
      return { bytes: await encodeWebpLossless(raster, q), mime: "image/webp" };
    case "avif":
      return { bytes: await encodeAvifLossless(raster, q), mime: "image/avif" };
    case "gif":
      return { bytes: await encodeRasterToGif(raster, q), mime: "image/gif" };
    case "bmp":
      return { bytes: encodeBmp24(raster), mime: "image/bmp" };
    case "ico":
      return { bytes: await encodeIcoFromRaster(raster), mime: "image/x-icon" };
    case "tiff": {
      throw new Error("TIFF encoding is not supported — use PNG/WEBP/AVIF for lossless.");
    }
    case "heic":
      throw new Error("HEIC encoding requires Apple toolchain — convert to AVIF/JPG/PNG instead.");
    case "jxl":
      return { bytes: await encodeJxl(raster, q), mime: "image/jxl" };
    case "j2k": {
      const ab = await encodePngWithOxipng(rasterToImageData(raster));
      return { bytes: new Uint8Array(ab), mime: target.mime };
    }
    case "dng":
      throw new Error("DNG encoding is not supported — use PNG/WEBP/AVIF/JXL for lossless.");
    case "raw":
      throw new Error(
        "RAW camera encoding is not supported — convert to PNG/WEBP/AVIF/JXL instead.",
      );
    case "pgm":
      return { bytes: encodePgmP5(raster), mime: "image/x-portable-graymap" };
    case "ppm":
      return { bytes: encodePpmP6(raster), mime: "image/x-portable-pixmap" };
    case "pnm":
      return { bytes: encodePpmP6(raster), mime: "image/x-portable-anymap" };
    case "pbm":
      return { bytes: encodePbmP4(raster), mime: "image/x-portable-bitmap" };
    case "pgx":
      return { bytes: encodePgx(raster), mime: "image/x-jpeg-ls" };
  }
  throw new Error(`encodeImage: no encoder for ${target.id}`);
}
