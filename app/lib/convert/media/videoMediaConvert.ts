import type { HandlerInput, HandlerOutput } from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { stripExtension } from "@/lib/convert/dataConvert";
import { mapProgressRange } from "@/lib/convert/progress";

/** FFmpeg video paths — progress only from ffmpeg.wasm during transcode/decode. */
export async function runVideoMediaConvert(input: HandlerInput): Promise<HandlerOutput> {
  const { source, target, options, onProgress, file } = input;
  const base = stripExtension(file.name);

  if (source.kind === "video" && target.kind === "video") {
    const { convertVideoToVideoDirect } = await import("@/lib/convert/encoders/video");
    const encoded = await convertVideoToVideoDirect(
      file,
      source.id,
      target,
      options,
      onProgress,
    );
    return {
      blob: new Blob([encoded.bytes], { type: target.mime }),
      filename: `${base}.${target.id}`,
      format: lookupFormat(target.id) ?? target,
    };
  }

  if (source.kind === "video" && target.kind === "audio") {
    const { decodeVideoToAudio } = await import("@/lib/convert/decoders/video");
    const { encodeAudio } = await import("@/lib/convert/encoders/audio");
    const audioBytes = await decodeVideoToAudio(
      file,
      mapProgressRange(onProgress, { start: 0, end: 0.65 }),
    );
    const encoded = await encodeAudio(
      audioBytes,
      target,
      options,
      mapProgressRange(onProgress, { start: 0.65, end: 1 }),
    );
    return {
      blob: new Blob([encoded.bytes], { type: target.mime }),
      filename: `${base}.${target.id}`,
      format: lookupFormat(target.id) ?? target,
    };
  }

  if (source.kind === "video" && target.kind === "image") {
    const { decodeVideoToFrame } = await import("@/lib/convert/decoders/video");
    const { encodeImage } = await import("@/lib/convert/encoders/image");
    const frame = await decodeVideoToFrame(file, onProgress);
    const { bytes, mime } = await encodeImage(frame, target);
    return {
      blob: new Blob([bytes], { type: mime }),
      filename: `${base}.${target.id}`,
      format: lookupFormat(target.id) ?? target,
    };
  }

  throw new Error(`video-media: unsupported conversion ${source.id} -> ${target.id}`);
}
