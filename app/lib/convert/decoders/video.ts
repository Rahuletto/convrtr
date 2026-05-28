/**
 * Video decoder using ffmpeg.wasm.
 * Decodes any video format to WAV audio or PNG frame.
 */

import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile } from "@ffmpeg/util";
import type { BytesIR, RasterIR } from "@/lib/convert/ir";

let ffmpegInstance: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;

function resetFFmpeg() {
  if (ffmpegInstance) {
    try {
      ffmpegInstance.terminate();
    } catch {}
    ffmpegInstance = null;
    loadPromise = null;
  }
}

async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance?.loaded) return ffmpegInstance;
  if (!loadPromise) {
    loadPromise = (async () => {
      const ffmpeg = new FFmpeg();
      ffmpeg.on("log", ({ message }) => {
        console.log("[ffmpeg:video]", message);
      });
      const origin =
        typeof window !== "undefined"
          ? window.location.origin
          : typeof self !== "undefined" && self.location
            ? self.location.origin
            : "";
      await ffmpeg.load({
        coreURL: origin
          ? `${origin}/assets/ffmpeg/ffmpeg-core.js`
          : "/assets/ffmpeg/ffmpeg-core.js",
        wasmURL: origin
          ? `${origin}/assets/ffmpeg/ffmpeg-core.wasm`
          : "/assets/ffmpeg/ffmpeg-core.wasm",
        classWorkerURL: origin ? `${origin}/assets/ffmpeg/worker.js` : "/assets/ffmpeg/worker.js",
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

  try {
    await ffmpeg.writeFile(inputName, await fetchFile(file));
    const code = await ffmpeg.exec(["-i", inputName, "-ar", "44100", "-ac", "2", outputName]);
    if (code !== 0) throw new Error(`ffmpeg decode video to audio failed with code ${code}`);

    const data = await ffmpeg.readFile(outputName);
    await ffmpeg.deleteFile(inputName);
    await ffmpeg.deleteFile(outputName);

    return {
      kind: "bytes",
      bytes: data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer),
      mime: "audio/wav",
    };
  } catch (err) {
    resetFFmpeg();
    throw err;
  }
}

export async function decodeVideoToFrame(file: File): Promise<RasterIR> {
  const ffmpeg = await getFFmpeg();

  const ext = file.name.split(".").pop() || "video";
  const inputName = `input_${Date.now()}.${ext}`;
  const outputName = `frame_${Date.now()}.png`;

  try {
    await ffmpeg.writeFile(inputName, await fetchFile(file));
    const code = await ffmpeg.exec(["-i", inputName, "-frames:v", "1", "-q:v", "2", outputName]);
    if (code !== 0) throw new Error(`ffmpeg decode video to frame failed with code ${code}`);

    const data = await ffmpeg.readFile(outputName);
    await ffmpeg.deleteFile(inputName);
    await ffmpeg.deleteFile(outputName);

    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
    const { pngBytesToRaster } = await import("@/lib/wasm/ffmpegRaster");
    return pngBytesToRaster(bytes);
  } catch (err) {
    resetFFmpeg();
    throw err;
  }
}
