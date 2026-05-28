import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile } from "@ffmpeg/util";
import type { FileKind } from "@/utils/fileKind";

let ffmpegInstance: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;

let ffmpegJobChain: Promise<unknown> = Promise.resolve();

function runExclusiveFfmpeg<T>(fn: () => Promise<T>): Promise<T> {
  const next = ffmpegJobChain.then(() => fn());
  ffmpegJobChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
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

async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance?.loaded) return ffmpegInstance;
  if (!loadPromise) {
    loadPromise = (async () => {
      const ffmpeg = new FFmpeg();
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

function extFromFilename(file: File): string {
  if (!file.name.includes(".")) return "";
  return file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase();
}

function safeInputName(file: File, index: number): string {
  const ext = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")) : "";
  return `in_${index}${ext || ".bin"}`;
}

// ---------------------------------------------------------------------------
// Scale -> encoding parameter conversions
// ---------------------------------------------------------------------------

function crfFromScale(scale: number): string {
  return String(Math.round(18 + (1 - scale) * 26));
}

function vp9CrfFromScale(scale: number): string {
  return String(Math.round(28 + (1 - scale) * 22));
}

function audioBitrateK(scale: number): string {
  return String(Math.max(48, Math.round(64 + scale * 256)));
}

function audioQscale(scale: number): string {
  return String(Math.min(9, Math.max(0, Math.round(9 - scale * 8))));
}

// ---------------------------------------------------------------------------
// Output extension selection
// ---------------------------------------------------------------------------

const VIDEO_EXTS = new Set(["mp4", "m4v", "mov", "webm", "mkv", "avi"]);
const AUDIO_EXTS = new Set(["mp3", "m4a", "aac", "ogg", "opus", "wav", "flac", "webm"]);

function videoOutputExt(file: File): string {
  const e = extFromFilename(file);
  return VIDEO_EXTS.has(e) ? e : "mp4";
}

function audioOutputExt(file: File): string {
  const e = extFromFilename(file);
  return AUDIO_EXTS.has(e) ? e : "mp3";
}

const AUDIO_MIME: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  ogg: "audio/ogg",
  opus: "audio/opus",
  wav: "audio/wav",
  flac: "audio/flac",
  webm: "audio/webm",
};

const VIDEO_MIME: Record<string, string> = {
  webm: "video/webm",
  mkv: "video/x-matroska",
};

// ---------------------------------------------------------------------------
// FFmpeg arg builders
// ---------------------------------------------------------------------------

function buildVideoArgs(input: string, out: string, outExt: string, scale: string): string[] {
  const vf = `scale=trunc(iw*${scale}/2)*2:trunc(ih*${scale}/2)*2`;

  if (outExt === "webm") {
    return [
      "-i",
      input,
      "-vf",
      vf,
      "-c:v",
      "libvpx-vp9",
      "-crf",
      vp9CrfFromScale(Number(scale)),
      "-b:v",
      "0",
      "-c:a",
      "libopus",
      "-b:a",
      "128k",
      out,
    ];
  }

  return [
    "-i",
    input,
    "-vf",
    vf,
    "-c:v",
    "libx264",
    "-crf",
    crfFromScale(Number(scale)),
    "-preset",
    "fast",
    "-c:a",
    "aac",
    "-b:a",
    `${audioBitrateK(Number(scale))}k`,
    "-movflags",
    "+faststart",
    out,
  ];
}

function buildVideoArgsNoAudio(input: string, out: string, scale: string): string[] {
  const vf = `scale=trunc(iw*${scale}/2)*2:trunc(ih*${scale}/2)*2`;
  return [
    "-i",
    input,
    "-vf",
    vf,
    "-c:v",
    "libx264",
    "-crf",
    crfFromScale(Number(scale)),
    "-preset",
    "fast",
    "-an",
    "-movflags",
    "+faststart",
    out,
  ];
}

function buildAudioArgs(input: string, out: string, outExt: string, scale: string): string[] {
  const q = audioQscale(Number(scale));

  switch (outExt) {
    case "mp3":
      return ["-i", input, "-c:a", "libmp3lame", "-q:a", q, out];
    case "m4a":
    case "aac": {
      const abr = Math.max(64, Math.round(96 + Number(scale) * 160));
      return ["-i", input, "-c:a", "aac", "-b:a", `${abr}k`, "-f", "ipod", out];
    }
    case "ogg":
    case "opus":
      return ["-i", input, "-c:a", "libopus", "-b:a", "128k", out];
    case "flac":
      return ["-i", input, "-c:a", "flac", "-compression_level", "8", out];
    case "wav":
      return ["-i", input, "-c:a", "adpcm_ms", out];
    case "webm":
      return ["-i", input, "-c:a", "libopus", "-b:a", "128k", out];
    default:
      return ["-i", input, "-c:a", "libmp3lame", "-q:a", q, out];
  }
}

// ---------------------------------------------------------------------------
// Cleanup helper
// ---------------------------------------------------------------------------

async function cleanup(ffmpeg: FFmpeg, ...names: string[]) {
  for (const name of names) {
    await ffmpeg.deleteFile(name).catch(() => undefined);
  }
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

export async function compressWithFfmpeg(
  file: File,
  kind: FileKind,
  scale: number,
  index: number,
  onProgress?: (ratio: number) => void,
): Promise<{ blob: Blob; filename: string }> {
  return runExclusiveFfmpeg(async () => {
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
        return await compressVideo(ffmpeg, file, input, base, index, s);
      }
      return await compressAudio(ffmpeg, file, input, base, index, s);
    } catch (err) {
      resetFFmpeg();
      throw err;
    } finally {
      ffmpeg.off("progress", onProg);
    }
  });
}

async function compressVideo(
  ffmpeg: FFmpeg,
  file: File,
  input: string,
  base: string,
  index: number,
  s: string,
): Promise<{ blob: Blob; filename: string }> {
  const outExt = videoOutputExt(file);
  const out = `out_v_${index}.${outExt}`;
  await cleanup(ffmpeg, out);

  const args = buildVideoArgs(input, out, outExt, s);
  let code = await ffmpeg.exec(args);

  if (code !== 0 && outExt !== "webm") {
    await cleanup(ffmpeg, out);
    code = await ffmpeg.exec(buildVideoArgsNoAudio(input, out, s));
  }
  if (code !== 0) throw new Error("ffmpeg video");

  const data = await ffmpeg.readFile(out);
  await cleanup(ffmpeg, input, out);
  const buf = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
  if (buf.byteLength === 0) throw new Error("ffmpeg produced empty video output");
  const mime = VIDEO_MIME[outExt] ?? "video/mp4";
  return {
    blob: new Blob([buf as unknown as ArrayBuffer], { type: mime }),
    filename: `${base}_comprzd.${outExt}`,
  };
}

async function compressAudio(
  ffmpeg: FFmpeg,
  file: File,
  input: string,
  base: string,
  index: number,
  s: string,
): Promise<{ blob: Blob; filename: string }> {
  let outExt = audioOutputExt(file);
  let out = `out_a_${index}.${outExt}`;
  await cleanup(ffmpeg, out);

  const args = buildAudioArgs(input, out, outExt, s);
  let code = await ffmpeg.exec(args);

  if (code !== 0 && outExt !== "mp3") {
    await cleanup(ffmpeg, out);
    outExt = "mp3";
    out = `out_a_${index}.mp3`;
    code = await ffmpeg.exec(buildAudioArgs(input, out, "mp3", s));
  }
  if (code !== 0) throw new Error("ffmpeg audio");

  const data = await ffmpeg.readFile(out);
  await cleanup(ffmpeg, input, out);
  const buf = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
  if (buf.byteLength === 0) throw new Error("ffmpeg produced empty audio output");
  return {
    blob: new Blob([buf as unknown as ArrayBuffer], { type: AUDIO_MIME[outExt] ?? "audio/mpeg" }),
    filename: `${base}_comprzd.${outExt}`,
  };
}
