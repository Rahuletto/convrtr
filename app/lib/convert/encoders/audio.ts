import {
  getEncoderFFmpeg,
  ffmpegExecRead,
  type FfmpegProgressFn,
} from "@/lib/convert/encoders/ffmpeg";
import type { BytesIR } from "@/lib/convert/ir";
import type { FormatSpec } from "@/lib/convert/formats";

export async function encodeAudio(
  input: BytesIR,
  target: FormatSpec,
  options?: { bitrate?: string },
  onProgress?: FfmpegProgressFn,
): Promise<BytesIR> {
  const ffmpeg = await getEncoderFFmpeg();

  const inputName = `input_${Date.now()}.wav`;
  const outputName = `output_${Date.now()}.${target.id}`;

  await ffmpeg.writeFile(inputName, input.bytes);

  const args = ["-i", inputName];
  const br = options?.bitrate || "256k";
  const mp3Br = options?.bitrate || "320k";

  if (target.id === "mp3") {
    args.push("-b:a", mp3Br);
  } else if (target.id === "aac") {
    args.push("-b:a", mp3Br);
  } else if (target.id === "flac") {
    args.push("-compression_level", "12");
  } else if (target.id === "wav") {
    args.push("-acodec", "pcm_s16le");
  } else if (target.id === "ogg") {
    args.push("-c:a", "libvorbis", "-b:a", br);
  } else if (target.id === "opus") {
    args.push("-c:a", "opus", "-strict", "-2", "-b:a", br, "-ar", "48000");
  } else if (target.id === "m4a") {
    args.push("-c:a", "aac", "-b:a", br);
  }

  args.push(outputName);

  const bytes = await ffmpegExecRead(ffmpeg, args, outputName, onProgress);
  await ffmpeg.deleteFile(inputName);
  await ffmpeg.deleteFile(outputName);

  return {
    kind: "bytes",
    bytes,
    mime: target.mime,
  };
}
