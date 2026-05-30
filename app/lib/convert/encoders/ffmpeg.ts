import { FFmpeg } from "@ffmpeg/ffmpeg";

import { getFFmpegLoadOptions } from "@/lib/wasm/ffmpegHelper";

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
      const options = await getFFmpegLoadOptions();
      await ffmpeg.load(options);
      ffmpegInstance = ffmpeg;
      return ffmpeg;
    })();
  }
  return loadPromise;
}

export type FfmpegProgressFn = (ratio: number) => void;

/** Map ffmpeg.wasm progress (0–1) into a sub-range of the overall conversion ratio. */
export async function withFfmpegProgress(
  ffmpeg: FFmpeg,
  work: () => Promise<void>,
  onProgress?: FfmpegProgressFn,
  range: { start: number; end: number } = { start: 0, end: 1 },
): Promise<void> {
  if (!onProgress) {
    await work();
    return;
  }

  const onProg = ({ progress }: { progress: number }) => {
    const t = Math.min(1, Math.max(0, progress));
    onProgress(range.start + t * (range.end - range.start));
  };

  ffmpeg.on("progress", onProg);
  try {
    await work();
  } finally {
    ffmpeg.off("progress", onProg);
  }
}

export async function ffmpegExecRead(
  ffmpeg: FFmpeg,
  args: string[],
  outputName: string,
  onProgress?: FfmpegProgressFn,
  progressRange: { start: number; end: number } = { start: 0, end: 1 },
): Promise<Uint8Array> {
  try {
    await withFfmpegProgress(
      ffmpeg,
      async () => {
        const code = await ffmpeg.exec(args);
        if (code !== 0) throw new Error(`ffmpeg failed with code ${code}`);
      },
      onProgress,
      progressRange,
    );
    const data = await ffmpeg.readFile(outputName);
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
    if (bytes.byteLength === 0) throw new Error("ffmpeg produced empty output");
    return bytes;
  } catch (err) {
    resetEncoderFFmpeg();
    throw err;
  }
}
