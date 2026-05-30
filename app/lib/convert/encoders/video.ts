import {
  getEncoderFFmpeg,
  ffmpegExecRead,
  type FfmpegProgressFn,
} from "@/lib/convert/encoders/ffmpeg";
import { convertVideoToVideoTiered } from "@/lib/convert/media/videoConvert";
import { buildReencodeFfmpegArgs } from "@/lib/convert/media/videoFfmpegEncode";
import type { BytesIR } from "@/lib/convert/ir";
import type { FormatSpec } from "@/lib/convert/formats";

export async function convertVideoToVideoDirect(
  file: File,
  sourceId: string,
  target: FormatSpec,
  options?: { resolution?: string },
  onProgress?: FfmpegProgressFn,
): Promise<BytesIR> {
  return convertVideoToVideoTiered(file, sourceId, target, options, onProgress);
}

export async function encodeVideo(
  input: BytesIR,
  target: FormatSpec,
  onProgress?: FfmpegProgressFn,
): Promise<BytesIR> {
  const ffmpeg = await getEncoderFFmpeg();

  const inputName = `input_${Date.now()}.wav`;
  const outputName = `output_${Date.now()}.${target.id}`;

  await ffmpeg.writeFile(inputName, input.bytes);

  const args = buildReencodeFfmpegArgs(inputName, outputName, target);
  const bytes = await ffmpegExecRead(ffmpeg, args, outputName, onProgress);
  await ffmpeg.deleteFile(inputName);
  await ffmpeg.deleteFile(outputName);

  return {
    kind: "bytes",
    bytes,
    mime: target.mime,
  };
}
