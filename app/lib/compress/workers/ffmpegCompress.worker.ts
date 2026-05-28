/**
 * Runs FFmpeg WASM compression off the main thread. FFmpeg's classWorkerURL
 * spawns a nested worker for WASM execution inside this dedicated worker.
 */
import type { FileKind } from "@/utils/fileKind";
import { compressWithFfmpeg } from "@/lib/compress/ffmpegCompress";

interface FfmpegCompressRequest {
  type: "compress";
  id: number;
  bytes: ArrayBuffer;
  name: string;
  mime: string;
  kind: FileKind;
  scale: number;
  index: number;
}

interface FfmpegProgressMessage {
  type: "progress";
  id: number;
  ratio: number;
}

interface FfmpegDoneMessage {
  type: "done";
  id: number;
  bytes?: ArrayBuffer;
  filename?: string;
  mime?: string;
  error?: string;
}

self.onmessage = async (ev: MessageEvent<FfmpegCompressRequest>) => {
  const msg = ev.data;
  if (msg.type !== "compress") return;

  try {
    const file = new File([msg.bytes], msg.name, { type: msg.mime });
    const result = await compressWithFfmpeg(
      file,
      msg.kind,
      msg.scale,
      msg.index,
      (ratio) => {
        self.postMessage({
          type: "progress",
          id: msg.id,
          ratio,
        } satisfies FfmpegProgressMessage);
      },
    );
    const out = await result.blob.arrayBuffer();
    self.postMessage(
      {
        type: "done",
        id: msg.id,
        bytes: out,
        filename: result.filename,
        mime: result.blob.type,
      } satisfies FfmpegDoneMessage,
      [out],
    );
  } catch (err) {
    self.postMessage({
      type: "done",
      id: msg.id,
      error: err instanceof Error ? err.message : "ffmpeg compress failed",
    } satisfies FfmpegDoneMessage);
  }
};
