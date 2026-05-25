/**
 * Video decoder using ffmpeg.wasm.
 * Decodes any video format to WAV audio or PNG frame.
 */

import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile } from "@ffmpeg/util";
import type { BytesIR, RasterIR } from "@/lib/convert/ir";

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

export async function decodeVideoToAudio(file: File): Promise<BytesIR> {
  const ffmpeg = await getFFmpeg();
  
  const ext = file.name.split(".").pop() || "video";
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

export async function decodeVideoToFrame(file: File): Promise<RasterIR> {
  const ffmpeg = await getFFmpeg();
  
  const ext = file.name.split(".").pop() || "video";
  const inputName = `input_${Date.now()}.${ext}`;
  const outputName = `frame_${Date.now()}.png`;
  
  await ffmpeg.writeFile(inputName, await fetchFile(file));
  await ffmpeg.exec(["-i", inputName, "-frames:v", "1", "-q:v", "2", outputName]);
  
  const data = await ffmpeg.readFile(outputName);
  await ffmpeg.deleteFile(inputName);
  await ffmpeg.deleteFile(outputName);
  
  const bytes =
    data instanceof Uint8Array
      ? data
      : new Uint8Array(data as ArrayBuffer);
  const { pngBytesToRaster } = await import("@/lib/wasm/ffmpegRaster");
  return pngBytesToRaster(bytes);
}

