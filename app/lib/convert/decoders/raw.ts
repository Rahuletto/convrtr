/**
 * RAW image decoder.
 * Supports all major RAW formats: NEF, ORF, RAF, ARW, CR2, CR3, DNG, etc.
 * Uses dcraw via WebAssembly to convert RAW to TIFF, then decodes the TIFF.
 */

import type { RasterIR } from "@/lib/convert/ir";
import { decodeTiff } from "./image";

export async function decodeRaw(file: File): Promise<RasterIR> {
  const dcraw = (await import("dcraw")).default;
  const arrayBuffer = await file.arrayBuffer();
  const buffer = new Uint8Array(arrayBuffer);
  
  // Convert RAW to TIFF using dcraw Emscripten module
  const tiffBytes = dcraw(buffer, { exportAsTiff: true, useHalfSize: true });
  if (!tiffBytes || tiffBytes.length === 0) {
    throw new Error("dcraw failed to decode RAW image");
  }
  
  const tiffBuffer = tiffBytes.buffer.slice(
    tiffBytes.byteOffset,
    tiffBytes.byteOffset + tiffBytes.byteLength
  );
  return await decodeTiff(tiffBuffer);
}

