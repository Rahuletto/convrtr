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

  // Copy the buffer — Emscripten's FS.write with canOwn=true takes ownership
  // of the backing ArrayBuffer, which can fail for buffers from File.arrayBuffer().
  // A plain slice creates an independent copy with a fresh ArrayBuffer.
  const buffer = new Uint8Array(arrayBuffer.slice());

  // Convert RAW to TIFF using dcraw Emscripten module
  let tiffBytes: Uint8Array;
  try {
    tiffBytes = dcraw(buffer, { exportAsTiff: true, useHalfSize: true });
  } catch (originalError: unknown) {
    const msg =
      originalError instanceof Error
        ? originalError.message
        : String(originalError);

    // Emscripten FS errors have a read-only `stack` property. When JS
    // internals try to assign to `.stack`, a secondary TypeError is thrown
    // that masks the real error. Extract the underlying message if present.
    const underlying = /Cannot assign to read only property 'stack' of object 'Error: (.+)'/.exec(msg);
    if (underlying) {
      throw new Error(`dcraw failed to decode RAW image: ${underlying[1]}`);
    }

    throw new Error(`dcraw failed to decode RAW image: ${msg}`);
  }
  if (!tiffBytes || tiffBytes.length === 0) {
    throw new Error("dcraw failed to decode RAW image: empty output");
  }

  const tiffBuffer = tiffBytes.buffer.slice(
    tiffBytes.byteOffset,
    tiffBytes.byteOffset + tiffBytes.byteLength,
  );
  return await decodeTiff(tiffBuffer);
}
