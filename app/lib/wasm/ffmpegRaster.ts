/**
 * ffmpeg.wasm for formats without jSquash codecs (GIF, BMP fallback decode, GIF encode).
 */

import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile } from "@ffmpeg/util";
import type { RasterIR } from "@/lib/convert/ir";
import { ensurePngDec } from "@/lib/wasm/jsquash";

let ffmpegInstance: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;
let queue: Promise<unknown> = Promise.resolve();

function runExclusive<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(fn, fn);
  queue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance?.loaded) return ffmpegInstance;
  loadPromise ??= (async () => {
    const ffmpeg = new FFmpeg();
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : typeof self !== "undefined" && self.location
          ? self.location.origin
          : "";
    await ffmpeg.load({
      coreURL: origin ? `${origin}/assets/ffmpeg/ffmpeg-core.js` : "/assets/ffmpeg/ffmpeg-core.js",
      wasmURL: origin
        ? `${origin}/assets/ffmpeg/ffmpeg-core.wasm`
        : "/assets/ffmpeg/ffmpeg-core.wasm",
      classWorkerURL: origin ? `${origin}/assets/ffmpeg/worker.js` : "/assets/ffmpeg/worker.js",
    });
    ffmpegInstance = ffmpeg;
    return ffmpeg;
  })();
  return loadPromise;
}

function resetFFmpeg() {
  if (ffmpegInstance) {
    try {
      ffmpegInstance.terminate();
    } catch {}
    ffmpegInstance = null;
    loadPromise = null;
  }
}

export async function pngBytesToRaster(png: Uint8Array): Promise<RasterIR> {
  await ensurePngDec();
  const { default: decode } = await import("@jsquash/png/decode");
  const img = await decode(png.buffer);
  if (!img) throw new Error("ffmpeg png decode failed");
  return {
    kind: "raster",
    width: img.width,
    height: img.height,
    data: img.data,
  };
}

/** Decode any browser-supported still image via ffmpeg → PNG → jSquash. */
export async function decodeRasterViaFfmpeg(file: File | Blob, label = "img"): Promise<RasterIR> {
  return runExclusive(async () => {
    try {
      const ffmpeg = await getFFmpeg();
      const ext = file instanceof File ? file.name.split(".").pop() || "bin" : "bin";
      const input = `dec_${label}.${ext}`;
      const output = `dec_${label}.png`;
      await ffmpeg.writeFile(input, await fetchFile(file));
      const code = await ffmpeg.exec(["-i", input, "-frames:v", "1", "-y", output]);
      await ffmpeg.deleteFile(input).catch(() => undefined);
      if (code !== 0) {
        await ffmpeg.deleteFile(output).catch(() => undefined);
        throw new Error(`ffmpeg image decode failed (${code})`);
      }
      const data = await ffmpeg.readFile(output);
      await ffmpeg.deleteFile(output).catch(() => undefined);
      const bytes = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
      return pngBytesToRaster(bytes);
    } catch (err) {
      resetFFmpeg();
      throw err;
    }
  });
}

export async function encodeRasterToGif(raster: RasterIR, quality = 80): Promise<Uint8Array> {
  return runExclusive(async () => {
    try {
      const ffmpeg = await getFFmpeg();
      const { encodePngWasm } = await import("@/lib/wasm/raster");
      const png = new Uint8Array(
        await encodePngWasm(
          new ImageData(
            raster.data as unknown as Uint8ClampedArray<ArrayBuffer>,
            raster.width,
            raster.height,
          ),
        ),
      );
      const input = `gif_in_${raster.width}x${raster.height}.png`;
      const output = `gif_out_${raster.width}x${raster.height}.gif`;
      await ffmpeg.writeFile(input, png);
      const q = Math.max(1, Math.min(31, Math.round(32 - (quality / 100) * 30)));
      const code = await ffmpeg.exec([
        "-i",
        input,
        "-vf",
        `fps=10,scale=${raster.width}:${raster.height}:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=256[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5`,
        "-loop",
        "0",
        "-gifflags",
        "+transdiff",
        "-q:v",
        String(q),
        "-y",
        output,
      ]);
      await ffmpeg.deleteFile(input).catch(() => undefined);
      if (code !== 0) {
        await ffmpeg.deleteFile(output).catch(() => undefined);
        throw new Error(`ffmpeg gif encode failed (${code})`);
      }
      const data = await ffmpeg.readFile(output);
      await ffmpeg.deleteFile(output).catch(() => undefined);
      return data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
    } catch (err) {
      resetFFmpeg();
      throw err;
    }
  });
}

/** Re-encode GIF for compression; returns null if ffmpeg fails. */
export async function recompressGifFile(file: File): Promise<Blob | null> {
  return runExclusive(async () => {
    try {
      const ffmpeg = await getFFmpeg();
      const input = `gif_cmp_in.gif`;
      const output = `gif_cmp_out.gif`;
      await ffmpeg.writeFile(input, await fetchFile(file));
      const code = await ffmpeg.exec(["-i", input, "-gifflags", "+transdiff", "-y", output]);
      await ffmpeg.deleteFile(input).catch(() => undefined);
      if (code !== 0) {
        await ffmpeg.deleteFile(output).catch(() => undefined);
        return null;
      }
      const data = await ffmpeg.readFile(output);
      await ffmpeg.deleteFile(output).catch(() => undefined);
      const bytes = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
      return new Blob([bytes], { type: "image/gif" });
    } catch (err) {
      resetFFmpeg();
      throw err;
    }
  });
}
