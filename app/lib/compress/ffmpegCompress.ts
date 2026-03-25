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

function extFromFilename(file: File): string {
  if (!file.name.includes(".")) return "";
  return file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase();
}

function videoOutputExt(file: File): string {
  const e = extFromFilename(file);
  if (["mp4", "m4v", "mov", "webm", "mkv", "avi"].includes(e)) return e;
  return "mp4";
}

function audioOutputExt(file: File): string {
  const e = extFromFilename(file);
  if (
    ["mp3", "m4a", "aac", "ogg", "opus", "wav", "flac", "webm"].includes(e)
  ) {
    return e;
  }
  return "mp3";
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

function vp9CrfFromScale(scale: number): string {
  return String(Math.round(28 + (1 - scale) * 22));
}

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
        const outExt = videoOutputExt(file);
        const out = `out_v_${index}.${outExt}`;
        const vf = `scale=trunc(iw*${s}/2)*2:trunc(ih*${s}/2)*2`;
        const crf = crfFromScale(scale);
        const br = audioBitrateK(scale);

        await ffmpeg.deleteFile(out).catch(() => undefined);

        if (outExt === "webm") {
          const code = await ffmpeg.exec([
            "-i",
            input,
            "-vf",
            vf,
            "-c:v",
            "libvpx-vp9",
            "-crf",
            vp9CrfFromScale(scale),
            "-b:v",
            "0",
            "-c:a",
            "libopus",
            "-b:a",
            "128k",
            out,
          ]);
          if (code !== 0) throw new Error("ffmpeg webm");
        } else {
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
            if (code !== 0) throw new Error("ffmpeg video");
          }
        }

        const data = await ffmpeg.readFile(out);
        await ffmpeg.deleteFile(input);
        await ffmpeg.deleteFile(out);
        const buf =
          data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
        const mime =
          outExt === "webm"
            ? "video/webm"
            : outExt === "mkv"
              ? "video/x-matroska"
              : "video/mp4";
        return {
          blob: new Blob([buf], { type: mime }),
          filename: `${base}_comprzd.${outExt}`,
        };
      }

      const outExt = audioOutputExt(file);
      let out = `out_a_${index}.${outExt}`;
      let resolvedExt = outExt;
      await ffmpeg.deleteFile(out).catch(() => undefined);

      if (outExt === "mp3") {
        const code = await ffmpeg.exec([
          "-i",
          input,
          "-c:a",
          "libmp3lame",
          "-q:a",
          audioQscale(scale),
          out,
        ]);
        if (code !== 0) throw new Error("ffmpeg audio mp3");
      } else if (outExt === "m4a" || outExt === "aac") {
        const abr = Math.max(64, Math.round(96 + scale * 160));
        const code = await ffmpeg.exec([
          "-i",
          input,
          "-c:a",
          "aac",
          "-b:a",
          `${abr}k`,
          "-f",
          "ipod",
          out,
        ]);
        if (code !== 0) throw new Error("ffmpeg audio aac");
      } else if (outExt === "ogg" || outExt === "opus") {
        const code = await ffmpeg.exec([
          "-i",
          input,
          "-c:a",
          "libopus",
          "-b:a",
          "128k",
          out,
        ]);
        if (code !== 0) throw new Error("ffmpeg audio opus");
      } else if (outExt === "flac") {
        const code = await ffmpeg.exec([
          "-i",
          input,
          "-c:a",
          "flac",
          "-compression_level",
          "8",
          out,
        ]);
        if (code !== 0) throw new Error("ffmpeg audio flac");
      } else if (outExt === "wav") {
        const code = await ffmpeg.exec([
          "-i",
          input,
          "-c:a",
          "adpcm_ms",
          out,
        ]);
        if (code !== 0) throw new Error("ffmpeg audio wav");
      } else if (outExt === "webm") {
        const code = await ffmpeg.exec([
          "-i",
          input,
          "-c:a",
          "libopus",
          "-b:a",
          "128k",
          out,
        ]);
        if (code !== 0) throw new Error("ffmpeg audio webm");
      } else {
        out = `out_a_${index}.mp3`;
        resolvedExt = "mp3";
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
        if (code !== 0) throw new Error("ffmpeg audio");
      }

      const data = await ffmpeg.readFile(out);
      await ffmpeg.deleteFile(input);
      await ffmpeg.deleteFile(out);
      const buf =
        data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
      const audioMime: Record<string, string> = {
        mp3: "audio/mpeg",
        m4a: "audio/mp4",
        aac: "audio/aac",
        ogg: "audio/ogg",
        opus: "audio/opus",
        wav: "audio/wav",
        flac: "audio/flac",
        webm: "audio/webm",
      };
      return {
        blob: new Blob([buf], { type: audioMime[resolvedExt] ?? "audio/mpeg" }),
        filename: `${base}_comprzd.${resolvedExt}`,
      };
    } finally {
      ffmpeg.off("progress", onProg);
    }
  });
}
