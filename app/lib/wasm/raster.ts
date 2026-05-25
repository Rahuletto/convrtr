/**
 * Raster ops: jSquash WASM resize + PNG/BMP encode.
 */

import type { RasterIR } from "@/lib/convert/ir";
import { rasterToImageData } from "@/lib/convert/ir";
import {
  isAggressiveLossyScale,
  isExhaustiveEffort,
} from "@/lib/compress/effort";
import {
  ensureMagicKernel,
  ensureOxipng,
  ensurePngEnc,
  ensureResize,
} from "@/lib/wasm/jsquash";

export async function resizeImageData(
  source: ImageData,
  width: number,
  height: number,
  fastResize = false,
): Promise<ImageData> {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  if (source.width === w && source.height === h) return source;

  await ensureResize();
  const useMagic =
    isExhaustiveEffort() && !fastResize;
  if (useMagic) {
    await ensureMagicKernel();
  }
  const resize = (await import("@jsquash/resize")).default;
  return resize(source, {
    width: w,
    height: h,
    method: useMagic ? "magicKernelSharp2021" : "lanczos3",
    fitMethod: "stretch",
    premultiply: true,
    linearRGB: true,
  });
}

export async function resizeRaster(
  raster: RasterIR,
  scale: number,
): Promise<RasterIR> {
  const w = Math.max(1, Math.round(raster.width * scale));
  const h = Math.max(1, Math.round(raster.height * scale));
  if (w === raster.width && h === raster.height) return raster;
  const resized = await resizeImageData(
    rasterToImageData(raster),
    w,
    h,
    isAggressiveLossyScale(scale),
  );
  return {
    kind: "raster",
    width: resized.width,
    height: resized.height,
    data: resized.data,
  };
}

export async function encodePngWasm(img: ImageData): Promise<ArrayBuffer> {
  await ensurePngEnc();
  const { default: encode } = await import("@jsquash/png/encode");
  return encode(img);
}

export async function encodePngLossless(
  img: ImageData,
  oxipng = true,
): Promise<ArrayBuffer> {
  const png = await encodePngWasm(img);
  if (!oxipng) return png;
  try {
    await ensureOxipng();
    const { optimise } = await import("@jsquash/oxipng");
    return await optimise(png, {
      level: 6,
      interlace: false,
      optimiseAlpha: true,
    });
  } catch {
    return png;
  }
}

/** 24-bit BMP (no canvas). */
export function encodeBmp24(raster: RasterIR): Uint8Array {
  const { width, height, data } = raster;
  const rowStride = Math.ceil((width * 3) / 4) * 4;
  const pixelBytes = rowStride * height;
  const fileSize = 54 + pixelBytes;
  const out = new Uint8Array(fileSize);
  const dv = new DataView(out.buffer);

  dv.setUint8(0, 0x42);
  dv.setUint8(1, 0x4d);
  dv.setUint32(2, fileSize, true);
  dv.setUint32(6, 0, true);
  dv.setUint32(10, 54, true);
  dv.setUint32(14, 40, true);
  dv.setInt32(18, width, true);
  dv.setInt32(22, height, true);
  dv.setUint16(26, 1, true);
  dv.setUint16(28, 24, true);
  dv.setUint32(30, 0, true);
  dv.setUint32(34, pixelBytes, true);
  dv.setUint32(38, 2835, true);
  dv.setUint32(42, 2835, true);
  dv.setUint32(46, 0, true);
  dv.setUint32(50, 0, true);

  let offset = 54;
  for (let y = height - 1; y >= 0; y--) {
    let col = 0;
    while (col < width) {
      const i = (y * width + col) * 4;
      out[offset++] = data[i + 2];
      out[offset++] = data[i + 1];
      out[offset++] = data[i];
      col++;
    }
    const pad = rowStride - width * 3;
    for (let p = 0; p < pad; p++) out[offset++] = 0;
  }
  return out;
}

export async function encodeIcoFromRaster(
  raster: RasterIR,
  maxDim = 256,
): Promise<Uint8Array> {
  const scale = Math.min(1, maxDim / Math.max(raster.width, raster.height));
  const w = Math.max(1, Math.round(raster.width * scale));
  const h = Math.max(1, Math.round(raster.height * scale));
  const small =
    w === raster.width && h === raster.height
      ? raster
      : {
          kind: "raster" as const,
          width: w,
          height: h,
          data: (await resizeImageData(rasterToImageData(raster), w, h)).data,
        };
  const png = new Uint8Array(
    await encodePngWasm(rasterToImageData(small)),
  );

  const header = new Uint8Array(6 + 16);
  const dv = new DataView(header.buffer);
  dv.setUint16(0, 0, true);
  dv.setUint16(2, 1, true);
  dv.setUint16(4, 1, true);
  dv.setUint8(6, w === 256 ? 0 : w);
  dv.setUint8(7, h === 256 ? 0 : h);
  dv.setUint8(8, 0);
  dv.setUint8(9, 0);
  dv.setUint16(10, 1, true);
  dv.setUint16(12, 32, true);
  dv.setUint32(14, png.byteLength, true);
  dv.setUint32(18, 22, true);

  const out = new Uint8Array(header.byteLength + png.byteLength);
  out.set(header, 0);
  out.set(png, header.byteLength);
  return out;
}
