/**
 * Shared utility for lazy loading and execution of heic2any conversion.
 */

export async function convertHeicToJpeg(blob: Blob, quality: number): Promise<Blob> {
  const heic2any = (await import("heic2any")).default;
  const converted = await heic2any({
    blob,
    toType: "image/jpeg",
    quality,
  });
  return Array.isArray(converted) ? converted[0] : converted;
}
