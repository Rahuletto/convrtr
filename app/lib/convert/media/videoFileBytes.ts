import { videoLog, videoLogWarn } from "@/lib/convert/media/videoLog";

/** Read a browser File into memory (avoid fetchFile silent empty fallback on large files). */
export async function loadVideoFileBytes(file: File): Promise<Uint8Array> {
  const t0 = performance.now();
  const ab = await file.arrayBuffer();
  const bytes = new Uint8Array(ab);

  videoLog("file.read.done", {
    expected: file.size,
    got: bytes.byteLength,
    ms: Math.round(performance.now() - t0),
  });

  if (file.size > 0 && bytes.byteLength === 0) {
    throw new Error(`Could not read "${file.name}" (0 bytes read, expected ${file.size})`);
  }
  if (bytes.byteLength !== file.size) {
    videoLogWarn("file.read.sizeMismatch", {
      expected: file.size,
      got: bytes.byteLength,
    });
  }

  return bytes;
}
