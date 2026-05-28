/**
 * Runs the full compressOne pipeline off the main thread. Sub-handlers run
 * directly in this worker (no nested workers) via inDedicatedWorker() branches.
 */
import { compressOne } from "@/lib/compress/compressOne";
import { warmupEncodePool } from "@/lib/compress/encodePool";

warmupEncodePool();

interface PipelineProgressMessage {
  type: "progress";
  id: number;
  ratio: number;
}

let lastProgressSentAt = 0;
const PROGRESS_MIN_MS = 250;

function reportProgress(id: number, ratio: number): void {
  const now = performance.now();
  if (ratio < 1 && ratio > 0 && now - lastProgressSentAt < PROGRESS_MIN_MS) return;
  lastProgressSentAt = now;
  self.postMessage({
    type: "progress",
    id,
    ratio,
  } satisfies PipelineProgressMessage);
}

interface PipelineRequest {
  type: "compress";
  id: number;
  file: File;
  level: string | undefined;
  index: number;
}

interface PipelineDoneMessage {
  type: "done";
  id: number;
  bytes?: ArrayBuffer;
  filename?: string;
  mime?: string;
  error?: string;
}

self.onmessage = async (ev: MessageEvent<PipelineRequest>) => {
  const msg = ev.data;
  if (msg.type !== "compress") return;

  try {
    lastProgressSentAt = 0;
    const result = await compressOne(msg.file, msg.level, msg.index, (ratio) => {
      reportProgress(msg.id, ratio);
    });
    const out = await result.blob.arrayBuffer();
    self.postMessage(
      {
        type: "done",
        id: msg.id,
        bytes: out,
        filename: result.filename,
        mime: result.blob.type,
      } satisfies PipelineDoneMessage,
      [out],
    );
  } catch (err) {
    self.postMessage({
      type: "done",
      id: msg.id,
      error: err instanceof Error ? err.message : "compress pipeline failed",
    } satisfies PipelineDoneMessage);
  }
};
