/**
 * Universal raster image decoder.
 */

import type { RasterIR, VectorIR } from "@/lib/convert/ir";
import type { FormatSpec } from "@/lib/convert/formats";
import { decodeRaw } from "./raw";
import {
  ensureAvifDec,
  ensureJpegDec,
  ensureJxlDec,
  ensurePngDec,
  ensureWebpDec,
} from "@/lib/wasm/jsquash";

async function decodeViaFfmpeg(file: File | Blob): Promise<RasterIR> {
  const { decodeRasterViaFfmpeg } = await import("@/lib/wasm/ffmpegRaster");
  return decodeRasterViaFfmpeg(file, "decode");
}

function rasterFromImage(img: ImageData | null, label: string): RasterIR {
  if (!img) throw new Error(`decode ${label}: codec returned null`);
  return { kind: "raster", width: img.width, height: img.height, data: img.data };
}

async function decodeJpegJsquash(buf: ArrayBuffer): Promise<RasterIR> {
  await ensureJpegDec();
  const { default: decode } = await import("@jsquash/jpeg/decode");
  return rasterFromImage(await decode(buf), "jpeg");
}

async function decodePngJsquash(buf: ArrayBuffer): Promise<RasterIR> {
  await ensurePngDec();
  const { default: decode } = await import("@jsquash/png/decode");
  return rasterFromImage(await decode(buf), "png");
}

async function decodeWebpJsquash(buf: ArrayBuffer): Promise<RasterIR> {
  await ensureWebpDec();
  const { default: decode } = await import("@jsquash/webp/decode");
  return rasterFromImage(await decode(buf), "webp");
}

async function decodeAvifJsquash(buf: ArrayBuffer): Promise<RasterIR> {
  await ensureAvifDec();
  const { default: decode } = await import("@jsquash/avif/decode");
  return rasterFromImage(await decode(buf), "avif");
}

export async function decodeTiff(buf: ArrayBuffer): Promise<RasterIR> {
  const UTIF = (await import("utif2")).default;
  const ifds = UTIF.decode(buf);
  if (!ifds.length) throw new Error("decode tiff: no IFD");
  UTIF.decodeImage(buf, ifds[0]);
  const rgba = UTIF.toRGBA8(ifds[0]);
  return {
    kind: "raster",
    width: ifds[0].width,
    height: ifds[0].height,
    data: new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.byteLength),
  };
}

async function decodeHeic(file: File | Blob): Promise<RasterIR> {
  const heic2any = (await import("heic2any")).default;
  const out = await heic2any({ blob: file, toType: "image/jpeg", quality: 1 });
  const blob = Array.isArray(out) ? out[0] : out;
  const buf = await blob.arrayBuffer();
  return decodeJpegJsquash(buf);
}

async function decodeJxl(buf: ArrayBuffer): Promise<RasterIR> {
  await ensureJxlDec();
  const { default: decode } = await import("@jsquash/jxl/decode");
  const imgData = await decode(buf);
  return {
    kind: "raster",
    width: imgData.width,
    height: imgData.height,
    data: imgData.data,
  };
}

function decodeNetpbm(buf: ArrayBuffer): RasterIR {
  const bytes = new Uint8Array(buf);
  let pos = 0;

  function skipWhitespaceAndComments(): void {
    while (pos < bytes.length) {
      const b = bytes[pos];
      if (b <= 32) {
        pos++;
      } else if (b === 35) {
        // '#'
        pos++;
        while (pos < bytes.length && bytes[pos] !== 10 && bytes[pos] !== 13) {
          pos++;
        }
      } else {
        break;
      }
    }
  }

  function nextInt(): number {
    skipWhitespaceAndComments();
    if (pos >= bytes.length) {
      throw new Error("Unexpected EOF while parsing Netpbm integer");
    }
    let val = 0;
    let hasDigits = false;
    while (pos < bytes.length) {
      const b = bytes[pos];
      if (b >= 48 && b <= 57) {
        // '0'-'9'
        val = val * 10 + (b - 48);
        pos++;
        hasDigits = true;
      } else if (b <= 32 || b === 35) {
        break;
      } else {
        // Skip any unexpected chars in the number token
        pos++;
      }
    }
    if (!hasDigits) {
      throw new Error("Expected integer token in Netpbm file");
    }
    return val;
  }

  function nextMagic(): string {
    skipWhitespaceAndComments();
    if (pos >= bytes.length) return "";
    let magic = "";
    while (pos < bytes.length && bytes[pos] > 32) {
      magic += String.fromCharCode(bytes[pos]);
      pos++;
    }
    return magic;
  }

  const magic = nextMagic();
  if (!magic || !magic.startsWith("P")) throw new Error("Invalid Netpbm format");
  const type = parseInt(magic.substring(1), 10);
  if (isNaN(type) || type < 1 || type > 6) throw new Error(`Unsupported Netpbm magic: ${magic}`);

  const width = nextInt();
  const height = nextInt();

  let maxVal = 255;
  if (type !== 1 && type !== 4) {
    maxVal = nextInt();
  }

  // Skip exactly one separator character (usually newline) before binary/raster data
  if (pos < bytes.length && bytes[pos] <= 32) {
    pos++;
  }

  const numPixels = width * height;
  const rgba = new Uint8ClampedArray(numPixels * 4);

  if (type === 1) {
    // P1: ASCII Bitmap (0/1)
    for (let i = 0; i < numPixels; i++) {
      const v = nextInt() === 1 ? 0 : 255;
      const idx = i * 4;
      rgba[idx] = v;
      rgba[idx + 1] = v;
      rgba[idx + 2] = v;
      rgba[idx + 3] = 255;
    }
  } else if (type === 2) {
    // P2: ASCII Graymap
    for (let i = 0; i < numPixels; i++) {
      const val = nextInt();
      const gray = Math.round((val / maxVal) * 255);
      const idx = i * 4;
      rgba[idx] = gray;
      rgba[idx + 1] = gray;
      rgba[idx + 2] = gray;
      rgba[idx + 3] = 255;
    }
  } else if (type === 3) {
    // P3: ASCII Pixmap (RGB)
    for (let i = 0; i < numPixels; i++) {
      const r = nextInt();
      const g = nextInt();
      const b = nextInt();
      const idx = i * 4;
      rgba[idx] = Math.round((r / maxVal) * 255);
      rgba[idx + 1] = Math.round((g / maxVal) * 255);
      rgba[idx + 2] = Math.round((b / maxVal) * 255);
      rgba[idx + 3] = 255;
    }
  } else if (type === 4) {
    // P4: Binary Bitmap
    const rowBytes = Math.ceil(width / 8);
    for (let r = 0; r < height; r++) {
      for (let c = 0; c < width; c++) {
        const byteIdx = pos + r * rowBytes + Math.floor(c / 8);
        if (byteIdx >= bytes.length) break;
        const bitIdx = 7 - (c % 8);
        const bit = (bytes[byteIdx] >> bitIdx) & 1;
        const v = bit === 1 ? 0 : 255;
        const idx = (r * width + c) * 4;
        rgba[idx] = v;
        rgba[idx + 1] = v;
        rgba[idx + 2] = v;
        rgba[idx + 3] = 255;
      }
    }
  } else if (type === 5) {
    // P5: Binary Graymap
    const sizeMultiplier = maxVal > 255 ? 2 : 1;
    for (let i = 0; i < numPixels; i++) {
      const byteIdx = pos + i * sizeMultiplier;
      if (byteIdx >= bytes.length) break;
      let val = bytes[byteIdx];
      if (sizeMultiplier === 2) {
        val = (val << 8) | bytes[byteIdx + 1];
      }
      const gray = Math.round((val / maxVal) * 255);
      const idx = i * 4;
      rgba[idx] = gray;
      rgba[idx + 1] = gray;
      rgba[idx + 2] = gray;
      rgba[idx + 3] = 255;
    }
  } else if (type === 6) {
    // P6: Binary Pixmap (RGB)
    const sizeMultiplier = maxVal > 255 ? 2 : 1;
    for (let i = 0; i < numPixels; i++) {
      const byteIdx = pos + i * 3 * sizeMultiplier;
      if (byteIdx + 2 * sizeMultiplier >= bytes.length) break;
      let r = bytes[byteIdx];
      let g = bytes[byteIdx + sizeMultiplier];
      let b = bytes[byteIdx + 2 * sizeMultiplier];
      if (sizeMultiplier === 2) {
        r = (r << 8) | bytes[byteIdx + 1];
        g = (g << 8) | bytes[byteIdx + sizeMultiplier + 1];
        b = (b << 8) | bytes[byteIdx + 2 * sizeMultiplier + 1];
      }
      const idx = i * 4;
      rgba[idx] = Math.round((r / maxVal) * 255);
      rgba[idx + 1] = Math.round((g / maxVal) * 255);
      rgba[idx + 2] = Math.round((b / maxVal) * 255);
      rgba[idx + 3] = 255;
    }
  }

  return { kind: "raster", width, height, data: rgba };
}

function decodePgx(buf: ArrayBuffer): RasterIR {
  const bytes = new Uint8Array(buf);
  let header = "";
  let idx = 0;
  while (idx < bytes.length && bytes[idx] !== 10 && bytes[idx] !== 13) {
    header += String.fromCharCode(bytes[idx]);
    idx++;
  }
  if (bytes[idx] === 13) idx++;
  if (bytes[idx] === 10) idx++;

  const tokens = header.trim().split(/\s+/);
  if (tokens[0] !== "PG") throw new Error("Invalid PGX format");

  const byteOrder = tokens[1];
  if (byteOrder !== "ML" && byteOrder !== "LM") {
    throw new Error(`Unsupported PGX byte order: ${byteOrder}`);
  }
  const isBigEndian = byteOrder === "ML";

  let sign = "+";
  let depth = 8;
  let width = 0;
  let height = 0;

  if (tokens[2] === "+" || tokens[2] === "-") {
    sign = tokens[2];
    depth = parseInt(tokens[3], 10);
    width = parseInt(tokens[4], 10);
    height = parseInt(tokens[5], 10);
  } else {
    depth = parseInt(tokens[2], 10);
    width = parseInt(tokens[3], 10);
    height = parseInt(tokens[4], 10);
  }

  if (isNaN(depth) || isNaN(width) || isNaN(height)) {
    throw new Error(`Failed to parse PGX header: ${header}`);
  }

  const isSigned = sign === "-";
  const numPixels = width * height;
  const rgba = new Uint8ClampedArray(numPixels * 4);
  const bytesPerPixel = Math.ceil(depth / 8);

  const minVal = isSigned ? -(1 << (depth - 1)) : 0;
  const maxVal = isSigned ? (1 << (depth - 1)) - 1 : (1 << depth) - 1;
  const range = maxVal - minVal;

  for (let i = 0; i < numPixels; i++) {
    const offset = idx + i * bytesPerPixel;
    if (offset >= bytes.length) break;

    let val = bytes[offset];
    if (bytesPerPixel === 2) {
      val = isBigEndian
        ? (bytes[offset] << 8) | bytes[offset + 1]
        : bytes[offset] | (bytes[offset + 1] << 8);
    }

    if (isSigned) {
      // Sign extend depth bits to 32-bit signed int
      const shift = 32 - depth;
      val = (val << shift) >> shift;
    }

    let gray = 0;
    if (range > 0) {
      const clamped = Math.max(minVal, Math.min(maxVal, val));
      gray = Math.round(((clamped - minVal) / range) * 255);
    }

    const rgbaIdx = i * 4;
    rgba[rgbaIdx] = gray;
    rgba[rgbaIdx + 1] = gray;
    rgba[rgbaIdx + 2] = gray;
    rgba[rgbaIdx + 3] = 255;
  }

  return { kind: "raster", width, height, data: rgba };
}

export async function decodeImage(file: File, source: FormatSpec): Promise<RasterIR | VectorIR> {
  if (source.id === "svg") {
    const svg = await file.text();
    const widthMatch = svg.match(/<svg[^>]*\bwidth=["'](\d+)(?:px)?["']/i);
    const heightMatch = svg.match(/<svg[^>]*\bheight=["'](\d+)(?:px)?["']/i);
    const viewBoxMatch = svg.match(
      /<svg[^>]*\bviewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.-]+)\s+([\d.-]+)\s*["']/i,
    );

    let width: number | undefined;
    let height: number | undefined;

    if (widthMatch) width = parseInt(widthMatch[1], 10);
    if (heightMatch) height = parseInt(heightMatch[1], 10);

    if ((!width || !height) && viewBoxMatch) {
      width = Math.round(parseFloat(viewBoxMatch[1]));
      height = Math.round(parseFloat(viewBoxMatch[2]));
    }

    return { kind: "vector", svg, width, height };
  }

  // RAW formats
  const rawFormats = [
    "nef",
    "orf",
    "raf",
    "arw",
    "cr2",
    "cr3",
    "dng",
    "raw",
    "k25",
    "kdc",
    "dcr",
    "mef",
    "mos",
    "mrw",
    "pef",
    "sr2",
    "srf",
    "srw",
    "x3f",
    "erf",
    "rw2",
    "rwl",
  ];
  if (rawFormats.includes(source.id)) {
    return await decodeRaw(file);
  }

  const buf = await file.arrayBuffer();
  try {
    switch (source.id) {
      case "jpg":
        return await decodeJpegJsquash(buf);
      case "png":
        return await decodePngJsquash(buf);
      case "webp":
        return await decodeWebpJsquash(buf);
      case "avif":
        return await decodeAvifJsquash(buf);
      case "tiff":
        return await decodeTiff(buf);
      case "heic":
        return await decodeHeic(file);
      case "jxl":
        return await decodeJxl(buf);
      case "ppm":
      case "pgm":
      case "pbm":
      case "pnm":
        return decodeNetpbm(buf);
      case "pgx":
        return decodePgx(buf);
    }
  } catch (e) {
    console.error("Decoder error:", e);
  }

  return decodeViaFfmpeg(file);
}

export async function rasterizeVector(vec: VectorIR, fallbackSize = 1024): Promise<RasterIR> {
  const { rasterizeSvgToRaster } = await import("@/lib/wasm/resvg");
  const maxDim = 8192;
  let width = vec.width;
  let height = vec.height;
  if (width && height && (width > maxDim || height > maxDim)) {
    const s = maxDim / Math.max(width, height);
    width = Math.round(width * s);
    height = Math.round(height * s);
  } else if (width && width > maxDim) {
    width = maxDim;
    height = undefined;
  } else if (height && height > maxDim) {
    height = maxDim;
    width = undefined;
  }
  return rasterizeSvgToRaster(vec.svg, {
    width,
    height,
    fallbackSize: Math.min(fallbackSize, maxDim),
  });
}
