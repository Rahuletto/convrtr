/**
 * Audio decoder using ffmpeg.wasm.
 * Decodes any audio format to WAV (intermediate format).
 */

import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile } from "@ffmpeg/util";
import type { BytesIR } from "@/lib/convert/ir";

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

export async function decodeAudio(file: File): Promise<BytesIR> {
  const ffmpeg = await getFFmpeg();
  
  const ext = file.name.split(".").pop() || "audio";
  const inputName = `input_${Date.now()}.${ext}`;
  const outputName = `output_${Date.now()}.wav`;
  
  await ffmpeg.writeFile(inputName, await fetchFile(file));
  await ffmpeg.exec(["-i", inputName, "-ar", "44100", "-ac", "2", outputName]);
  
  const data = await ffmpeg.readFile(outputName);
  await ffmpeg.deleteFile(inputName);
  await ffmpeg.deleteFile(outputName);
  
  return {
    kind: "bytes",
    bytes: data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer),
    mime: "audio/wav",
  };
}

