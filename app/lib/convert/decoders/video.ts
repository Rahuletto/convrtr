/**
 * Video decoder using ffmpeg.wasm.
 * Decodes any video format to WAV audio or PNG frame.
 */

import { fetchFile } from "@ffmpeg/util";
import type { BytesIR, RasterIR } from "@/lib/convert/ir";
import {
  getEncoderFFmpeg,
  ffmpegExecRead,
  type FfmpegProgressFn,
} from "@/lib/convert/encoders/ffmpeg";

export async function decodeVideoToAudio(
  file: File,
  onProgress?: FfmpegProgressFn,
): Promise<BytesIR> {
  const ffmpeg = await getEncoderFFmpeg();
  const ext = file.name.split(".").pop() || "video";
  const inputName = `input_${Date.now()}.${ext}`;
  const outputName = `output_${Date.now()}.wav`;

  await ffmpeg.writeFile(inputName, await fetchFile(file));

  const bytes = await ffmpegExecRead(
    ffmpeg,
    ["-i", inputName, "-ar", "44100", "-ac", "2", outputName],
    outputName,
    onProgress,
  );

  await ffmpeg.deleteFile(inputName);
  await ffmpeg.deleteFile(outputName);

  return {
    kind: "bytes",
    bytes,
    mime: "audio/wav",
  };
}

export async function decodeVideoToFrame(
  file: File,
  onProgress?: FfmpegProgressFn,
): Promise<RasterIR> {
  const ffmpeg = await getEncoderFFmpeg();
  const ext = file.name.split(".").pop() || "video";
  const inputName = `input_${Date.now()}.${ext}`;
  const outputName = `frame_${Date.now()}.png`;

  await ffmpeg.writeFile(inputName, await fetchFile(file));

  const bytes = await ffmpegExecRead(
    ffmpeg,
    ["-i", inputName, "-frames:v", "1", "-q:v", "2", outputName],
    outputName,
    onProgress,
  );

  await ffmpeg.deleteFile(inputName);
  await ffmpeg.deleteFile(outputName);

  const { pngBytesToRaster } = await import("@/lib/wasm/ffmpegRaster");
  return pngBytesToRaster(bytes);
}
