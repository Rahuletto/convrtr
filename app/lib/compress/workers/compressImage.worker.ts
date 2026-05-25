/**
 * Full image compress job — keeps UI thread free.
 */

import {
  compressRasterImageCore,
  compressRasterImageLosslessCore,
} from "../imageCore";

interface CompressJob {
  type: "compress";
  id: number;
  lossless: boolean;
  scale: number;
  budget?: number;
  name: string;
  mime: string;
  bytes: ArrayBuffer;
}

self.onmessage = async (ev: MessageEvent<CompressJob>) => {
  const msg = ev.data;
  if (msg.type !== "compress") return;

  try {
    const file = new File([msg.bytes], msg.name, { type: msg.mime });
    const report = (ratio: number) => {
      self.postMessage({ type: "progress", id: msg.id, ratio });
    };

    const result = msg.lossless
      ? await compressRasterImageLosslessCore(file)
      : await compressRasterImageCore(
          file,
          msg.scale,
          msg.budget,
          report,
        );

    const out = await result.blob.arrayBuffer();
    self.postMessage(
      {
        type: "done",
        id: msg.id,
        bytes: out,
        ext: result.ext,
      },
      [out],
    );
  } catch (err) {
    self.postMessage({
      type: "done",
      id: msg.id,
      error: err instanceof Error ? err.message : "compress failed",
    });
  }
};
