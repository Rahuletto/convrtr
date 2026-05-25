/**
 * Audio encoder using ffmpeg.wasm.
 * Encodes WAV (intermediate) to any audio format.
 */

import { FFmpeg } from "@ffmpeg/ffmpeg";
import type { BytesIR } from "@/lib/convert/ir";
import type { FormatSpec } from "@/lib/convert/formats";

let ffmpegInstance: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;

async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance?.loaded) return ffmpegInstance;
  if (!loadPromise) {
    loadPromise = (async () => {
      const ffmpeg = new FFmpeg();
      await ffmpeg.load({
        coreURL: "/assets/ffmpeg/ffmpeg-core.js",
        wasmURL: "/assets/ffmpeg/ffmpeg-core.wasm",
      });
      ffmpegInstance = ffmpeg;
      return ffmpeg;
    })();
  }
  return loadPromise;
}

export async function encodeAudio(
  input: BytesIR,
  target: FormatSpec,
  options?: { bitrate?: string },
): Promise<BytesIR> {
  const ffmpeg = await getFFmpeg();
  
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
    args.push("-c:a", "libopus", "-b:a", br);
  } else if (target.id === "opus") {
    args.push("-b:a", br);
  } else if (target.id === "m4a") {
    args.push("-c:a", "aac", "-b:a", br);
  }
  
  args.push(outputName);
  
  await ffmpeg.exec(args);
  
  const data = await ffmpeg.readFile(outputName);
  await ffmpeg.deleteFile(inputName);
  await ffmpeg.deleteFile(outputName);
  
  return {
    kind: "bytes",
    bytes: data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer),
    mime: target.mime,
  };
}

