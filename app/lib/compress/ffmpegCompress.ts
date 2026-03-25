import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile } from "@ffmpeg/util";
import type { FileKind } from "@/utils/fileKind";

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

function safeInputName(file: File, index: number): string {
  const ext = file.name.includes(".")
    ? file.name.slice(file.name.lastIndexOf("."))
    : "";
  return `in_${index}${ext || ".bin"}`;
}

function crfFromScale(scale: number): string {
  return String(Math.round(18 + (1 - scale) * 26));
}

function audioQscale(scale: number): string {
  return String(Math.min(9, Math.max(0, Math.round(9 - scale * 8))));
}

function audioBitrateK(scale: number): string {
  return String(Math.max(48, Math.round(64 + scale * 256)));
}

export async function compressWithFfmpeg(
  file: File,
  kind: FileKind,
  scale: number,
  index: number,
  onProgress?: (ratio: number) => void,
): Promise<{ blob: Blob; filename: string }> {
  const ffmpeg = await getFFmpeg();
  const onProg = ({ progress }: { progress: number }) => {
    onProgress?.(Math.min(1, Math.max(0, progress)));
  };
  ffmpeg.on("progress", onProg);
  const input = safeInputName(file, index);
  const base = file.name.replace(/\.[^/.]+$/, "");
  const s = scale.toFixed(4);

  try {
    await ffmpeg.writeFile(input, await fetchFile(file));

    if (kind === "video") {
      const out = `out_v_${index}.mp4`;
      const vf = `scale=trunc(iw*${s}/2)*2:trunc(ih*${s}/2)*2`;
      const crf = crfFromScale(scale);
      const br = audioBitrateK(scale);
      await ffmpeg.deleteFile(out).catch(() => undefined);
      let code = await ffmpeg.exec([
        "-i",
        input,
        "-vf",
        vf,
        "-c:v",
        "libx264",
        "-crf",
        crf,
        "-preset",
        "fast",
        "-c:a",
        "aac",
        "-b:a",
        `${br}k`,
        "-movflags",
        "+faststart",
        out,
      ]);
      if (code !== 0) {
        await ffmpeg.deleteFile(out).catch(() => undefined);
        code = await ffmpeg.exec([
          "-i",
          input,
          "-vf",
          vf,
          "-c:v",
          "libx264",
          "-crf",
          crf,
          "-preset",
          "fast",
          "-an",
          "-movflags",
          "+faststart",
          out,
        ]);
        if (code !== 0) {
          throw new Error("ffmpeg video");
        }
      }
      const data = await ffmpeg.readFile(out);
      await ffmpeg.deleteFile(input);
      await ffmpeg.deleteFile(out);
      const buf =
        data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
      return {
        blob: new Blob([buf], { type: "video/mp4" }),
        filename: `${base}_compressed.mp4`,
      };
    }

    const out = `out_a_${index}.mp3`;
    await ffmpeg.deleteFile(out).catch(() => undefined);
    const code = await ffmpeg.exec([
      "-i",
      input,
      "-c:a",
      "libmp3lame",
      "-q:a",
      audioQscale(scale),
      out,
    ]);
    if (code !== 0) {
      throw new Error("ffmpeg audio");
    }
    const data = await ffmpeg.readFile(out);
    await ffmpeg.deleteFile(input);
    await ffmpeg.deleteFile(out);
    const buf =
      data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
    return {
      blob: new Blob([buf], { type: "audio/mpeg" }),
      filename: `${base}_compressed.mp3`,
    };
  } finally {
    ffmpeg.off("progress", onProg);
  }
}
