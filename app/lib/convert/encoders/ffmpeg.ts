import { FFmpeg } from "@ffmpeg/ffmpeg";

let ffmpegInstance: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;

export function resetEncoderFFmpeg() {
  if (ffmpegInstance) {
    try {
      ffmpegInstance.terminate();
    } catch {}
    ffmpegInstance = null;
    loadPromise = null;
  }
}

export async function getEncoderFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance?.loaded) return ffmpegInstance;
  if (!loadPromise) {
    loadPromise = (async () => {
      const ffmpeg = new FFmpeg();
      ffmpeg.on("log", ({ message }) => {
        console.log("[ffmpeg:encoder]", message);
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

export async function ffmpegExecRead(
  ffmpeg: FFmpeg,
  args: string[],
  outputName: string,
): Promise<Uint8Array> {
  try {
    const code = await ffmpeg.exec(args);
    if (code !== 0) throw new Error(`ffmpeg failed with code ${code}`);
    const data = await ffmpeg.readFile(outputName);
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
    if (bytes.byteLength === 0) throw new Error("ffmpeg produced empty output");
    return bytes;
  } catch (err) {
    resetEncoderFFmpeg();
    throw err;
  }
}
