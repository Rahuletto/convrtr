/**
 * Image compression core (runs on main thread or inside compress worker).
 */

import {
  pickSmallestOrOriginal,
  targetByteBudget,
} from "@/lib/compress/budget";
import type { LossyFormat } from "@/lib/compress/encodeOptions";
import {
  encodeLossyPixels,
  isEncodePoolReady,
} from "@/lib/compress/encodePool";
import {
  coarseQualitySamples,
  extraResizeScales,
  isAggressiveLossyScale,
  lossyFormatsForPixels,
  lossyQualityLadder,
} from "@/lib/compress/effort";
import { yieldToMain } from "@/lib/compress/scheduler";
import { formatFromFile } from "@/lib/convert/formats";
import { decodeImage } from "@/lib/convert/decoders/image";
import type { RasterIR } from "@/lib/convert/ir";
import { rasterToImageData } from "@/lib/convert/ir";
import { mozjpegOptions } from "@/lib/compress/encodeOptions";
import {
  ensureJpegEnc,
  ensureOxipng,
  ensureWebpEnc,
} from "@/lib/wasm/jsquash";
import { recompressGifFile } from "@/lib/wasm/ffmpegRaster";
import {
  encodePngLossless,
  resizeRaster,
} from "@/lib/wasm/raster";
import { isExhaustiveEffort } from "@/lib/compress/effort";

export type CompressProgressFn = (ratio: number) => void;

function extFromFile(file: File): string {
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  if (file.type === "image/jpeg" || file.type === "image/jpg") return "jpg";
  const m = file.name.match(/\.([^.]+)$/i);
  return m ? m[1].toLowerCase() : "jpg";
}

function extFromFilename(file: File): string {
  const m = file.name.match(/\.([^.]+)$/i);
  if (!m) return extFromFile(file);
  const e = m[1].toLowerCase();
  if (
    e === "jpeg" ||
    e === "jpg" ||
    e === "png" ||
    e === "webp" ||
    e === "gif"
  ) {
    return e;
  }
  return extFromFile(file);
}

function jpegExtForFilename(file: File): "jpeg" | "jpg" {
  const e = extFromFilename(file);
  return e === "jpeg" ? "jpeg" : "jpg";
}

async function tryOxipng(pngBytes: ArrayBuffer): Promise<ArrayBuffer | null> {
  try {
    await yieldToMain();
    await ensureOxipng();
    const { optimise } = await import("@jsquash/oxipng");
    const out = await optimise(pngBytes, {
      level: 4,
      interlace: false,
      optimiseAlpha: true,
    });
    await yieldToMain();
    return out;
  } catch {
    return null;
  }
}

function extForFormat(format: LossyFormat, file: File): string {
  if (format === "jpg") return jpegExtForFilename(file);
  return format;
}

async function tryEncodeCandidate(
  imgData: ImageData,
  file: File,
  format: LossyFormat,
  q: number,
  scale: number,
): Promise<{ blob: Blob; ext: string } | null> {
  await yieldToMain();
  const blob = await encodeLossyPixels({
    format,
    imgData,
    quality: q,
    scale,
  });
  if (!blob) return null;
  return { blob, ext: extForFormat(format, file) };
}

async function findSmallestLossyEncode(
  imgData: ImageData,
  file: File,
  scale: number,
  byteBudget?: number,
  onProgress?: CompressProgressFn,
): Promise<{ blob: Blob; ext: string }> {
  const ladder = lossyQualityLadder(scale, file.size);
  const pixels = imgData.width * imgData.height;
  const formats = lossyFormatsForPixels(pixels, isEncodePoolReady(), scale);
  let best: { blob: Blob; ext: string } | null = null;
  const totalSteps = formats.length * ladder.length;
  let step = 0;

  const consider = (candidate: { blob: Blob; ext: string } | null) => {
    if (candidate && (!best || candidate.blob.size < best.blob.size)) {
      best = candidate;
    }
  };

  for (const format of formats) {
    const coarse = coarseQualitySamples(ladder);
    for (const q of coarse) {
      await yieldToMain();
      consider(await tryEncodeCandidate(imgData, file, format, q, scale));
      step++;
      onProgress?.(0.45 + (step / totalSteps) * 0.45);
      if (byteBudget && best && best.blob.size <= byteBudget) {
        return best;
      }
    }

    const remaining = ladder.filter((q) => !coarse.includes(q));
    for (const q of remaining) {
      await yieldToMain();
      consider(await tryEncodeCandidate(imgData, file, format, q, scale));
      step++;
      onProgress?.(0.45 + (step / totalSteps) * 0.45);
      if (byteBudget && best && best.blob.size <= byteBudget) {
        return best;
      }
    }

    if (best && byteBudget && best.blob.size <= byteBudget * 0.88) {
      break;
    }
  }

  if (!best) throw new Error("image encode failed");
  return best;
}

async function decodeFileToRaster(file: File): Promise<RasterIR> {
  const spec = formatFromFile(file);
  if (spec?.kind === "image") {
    const ir = await decodeImage(file, spec);
    if (ir.kind === "raster") return ir;
  }
  const { decodeRasterViaFfmpeg } = await import("@/lib/wasm/ffmpegRaster");
  return decodeRasterViaFfmpeg(file, "compress");
}

export async function encodeRasterIrToJpeg(
  page: RasterIR,
  scale: number,
): Promise<Uint8Array> {
  await ensureJpegEnc();
  const { default: encode } = await import("@jsquash/jpeg/encode");
  const imgData = rasterToImageData(page);
  const baseQ = Math.round(Math.min(86, Math.max(18, (0.3 + scale * 0.52) * 100)));
  const qualities = isExhaustiveEffort()
    ? [baseQ, Math.round(baseQ * 0.72), Math.round(baseQ * 0.5)]
    : [baseQ];

  let smallest: Uint8Array | null = null;
  for (const q of qualities) {
    await yieldToMain();
    const ab = await encode(imgData, mozjpegOptions(q, scale));
    const bytes = new Uint8Array(ab);
    if (!smallest || bytes.byteLength < smallest.byteLength) smallest = bytes;
  }
  if (!smallest) throw new Error("pdf raster jpeg failed");
  return smallest;
}

export async function compressRasterImageCore(
  file: File,
  scale: number,
  byteBudget?: number,
  onProgress?: CompressProgressFn,
): Promise<{ blob: Blob; ext: string }> {
  onProgress?.(0.05);
  const originalBytes = await file.arrayBuffer();
  const original = new Blob([originalBytes], {
    type: file.type || "application/octet-stream",
  });
  const budget = byteBudget ?? targetByteBudget(file.size, scale);
  const candidates: { blob: Blob; ext: string }[] = [];
  const resizeScales = extraResizeScales(scale, file.size);
  const isPng =
    file.type === "image/png" || extFromFilename(file) === "png";

  onProgress?.(0.1);
  await yieldToMain();
  const baseRaster = await decodeFileToRaster(file);
  onProgress?.(0.2);

  const aggressive = isAggressiveLossyScale(scale);

  if (isPng && !aggressive) {
    const oxOrig = await tryOxipng(originalBytes);
    if (oxOrig) {
      candidates.push({
        blob: new Blob([oxOrig], { type: "image/png" }),
        ext: "png",
      });
      if (oxOrig.byteLength <= budget && file.size < 1_500_000) {
        const mid = Math.round(
          lossyQualityLadder(scale, file.size)[
            Math.floor(lossyQualityLadder(scale, file.size).length / 2)
          ],
        );
        const imgData = rasterToImageData(baseRaster);
        const quick = await tryEncodeCandidate(
          imgData,
          file,
          "webp",
          mid,
          scale,
        );
        if (quick) candidates.push(quick);
        onProgress?.(0.95);
        let best = candidates[0];
        for (const c of candidates.slice(1)) {
          if (c.blob.size < best.blob.size) best = c;
        }
        const out = pickSmallestOrOriginal([best.blob], original);
        const ext =
          out.size >= original.size ? extFromFilename(file) : best.ext;
        return { blob: out, ext };
      }
    }
  }

  const scaleCount = resizeScales.length;
  for (let si = 0; si < scaleCount; si++) {
    const rs = resizeScales[si];
    await yieldToMain();
    onProgress?.(0.25 + (si / scaleCount) * 0.2);
    const raster = await resizeRaster(baseRaster, rs);
    const imgData = rasterToImageData(raster);

    if (isPng && !aggressive && !isEncodePoolReady()) {
      const ox = await encodePngLossless(imgData);
      if (ox.byteLength > 0) {
        candidates.push({
          blob: new Blob([ox], { type: "image/png" }),
          ext: "png",
        });
      }
    }

    const lossy = await findSmallestLossyEncode(
      imgData,
      file,
      scale,
      budget,
      onProgress,
    );
    if (lossy.blob.size <= budget || rs === resizeScales[0]) {
      candidates.push(lossy);
    }

    const smallest = candidates.reduce((a, c) =>
      c.blob.size < a.blob.size ? c : a,
    );
    if (smallest.blob.size <= budget * 0.9 && si < scaleCount - 1) {
      break;
    }
  }

  if (candidates.length === 0) {
    await yieldToMain();
    const raster = await resizeRaster(baseRaster, scale);
    candidates.push(
      await findSmallestLossyEncode(
        rasterToImageData(raster),
        file,
        scale,
        budget,
        onProgress,
      ),
    );
  }

  let best = candidates[0];
  for (const c of candidates.slice(1)) {
    if (c.blob.size < best.blob.size) best = c;
  }

  onProgress?.(1);
  const out = pickSmallestOrOriginal([best.blob], original);
  const ext =
    out.size >= original.size ? extFromFilename(file) : best.ext;
  return { blob: out, ext };
}

function losslessPreferSmaller(
  original: Blob,
  candidate: Blob,
  ext: string,
): { blob: Blob; ext: string } {
  return candidate.size < original.size
    ? { blob: candidate, ext }
    : { blob: original, ext };
}

export async function compressRasterImageLosslessCore(
  file: File,
): Promise<{ blob: Blob; ext: string }> {
  const ext = extFromFilename(file);
  const originalBytes = await file.arrayBuffer();
  const original = new Blob([originalBytes], {
    type: file.type || "application/octet-stream",
  });

  if (file.type === "image/png" || ext === "png") {
    const ox = await tryOxipng(originalBytes);
    if (ox) {
      return losslessPreferSmaller(
        original,
        new Blob([ox], { type: "image/png" }),
        "png",
      );
    }
    return { blob: original, ext: "png" };
  }

  if (file.type === "image/gif" || ext === "gif") {
    const recompressed = await recompressGifFile(file);
    if (recompressed) {
      return losslessPreferSmaller(original, recompressed, "gif");
    }
    return { blob: original, ext: "gif" };
  }

  const raster = await decodeFileToRaster(file);
  const imgData = rasterToImageData(raster);

  if (file.type === "image/webp" || ext === "webp") {
    await ensureWebpEnc();
    const { default: encode } = await import("@jsquash/webp/encode");
    const ab = await encode(imgData, { lossless: 1, method: 6, pass: 2 });
    return losslessPreferSmaller(
      original,
      new Blob([ab], { type: "image/webp" }),
      "webp",
    );
  }

  const ox = await encodePngLossless(imgData);
  return losslessPreferSmaller(
    original,
    new Blob([ox], { type: "image/png" }),
    "png",
  );
}

export function compressedImageFilename(
  originalName: string,
  ext: string,
): string {
  const base = originalName.replace(/\.[^/.]+$/, "");
  return `${base}_comprzd.${ext}`;
}
