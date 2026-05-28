/**
 * Worker that converts HEIC files to JPEG off the main thread using heic2any.
 * This prevents the CPU-heavy HEIC decoding from blocking the UI.
 */
import heic2any from "heic2any";

interface HeicJob {
  type: "heic";
  id: number;
  bytes: ArrayBuffer;
  quality: number;
  name: string;
}

interface HeicDoneMessage {
  type: "done";
  id: number;
  bytes?: ArrayBuffer;
  error?: string;
}

self.onmessage = async (ev: MessageEvent<HeicJob>) => {
  const msg = ev.data;
  if (msg.type !== "heic") return;

  try {
    const inputBlob = new Blob([msg.bytes], { type: "image/heic" });
    const converted = await heic2any({
      blob: inputBlob,
      toType: "image/jpeg",
      quality: msg.quality,
    });
    const resultBlob = Array.isArray(converted) ? converted[0] : converted;
    const out = await resultBlob.arrayBuffer();
    self.postMessage(
      { type: "done", id: msg.id, bytes: out } satisfies HeicDoneMessage,
      [out],
    );
  } catch (err) {
    self.postMessage({
      type: "done",
      id: msg.id,
      error: err instanceof Error ? err.message : "HEIC conversion failed",
    } satisfies HeicDoneMessage);
  }
};
