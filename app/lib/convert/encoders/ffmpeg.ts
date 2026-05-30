import { FFmpeg } from "@ffmpeg/ffmpeg";

import {
  parseFfprobeJson,
  parseFfmpegIoLog,
  type VideoFileProbe,
} from "@/lib/convert/media/videoProbe";
import { logSnippet, videoLog, videoLogWarn } from "@/lib/convert/media/videoLog";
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

/** Run ffprobe and return parsed JSON text (empty string on failure). */
export async function ffmpegFfprobeJson(ffmpeg: FFmpeg, inputName: string): Promise<string> {
  const probeName = `probe_${Date.now()}.json`;
  try {
    const code = await ffmpeg.ffprobe([
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_streams",
      "-show_format",
      "-i",
      inputName,
      "-o",
      probeName,
    ]);
    videoLog("probe.ffprobe.file", { inputName, exitCode: code, probeName });
    if (code === 0) {
      const data = await ffmpeg.readFile(probeName);
      await ffmpeg.deleteFile(probeName);
      if (typeof data === "string" && data.includes('"streams"')) return data;
      const text = typeof data === "string" ? data : new TextDecoder().decode(data);
      if (text.includes('"streams"')) return text;
      videoLogWarn("probe.ffprobe.file.empty", { jsonChars: text.length });
    }
  } catch (err) {
    videoLogWarn("probe.ffprobe.file.error", {
      error: err instanceof Error ? err.message : String(err),
    });
    try {
      await ffmpeg.deleteFile(probeName);
    } catch {}
  }

  videoLog("probe.ffprobe.fallback.logs");
  return ffmpegFfprobeJsonFromLogs(ffmpeg, inputName);
}

/** Fallback when MEMFS probe output is unavailable — parse JSON from ffprobe logs. */
async function ffmpegFfprobeJsonFromLogs(ffmpeg: FFmpeg, inputName: string): Promise<string> {
  const lines: string[] = [];
  const onLog = ({ message }: { message: string }) => {
    lines.push(message);
  };
  ffmpeg.on("log", onLog);
  try {
    const code = await ffmpeg.ffprobe([
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_streams",
      "-show_format",
      "-i",
      inputName,
    ]);
    videoLog("probe.ffprobe.logs", { exitCode: code, lineCount: lines.length });
    if (code !== 0) return "";
    const joined = lines.join("\n");
    const start = joined.indexOf("{");
    const end = joined.lastIndexOf("}");
    if (start === -1 || end <= start) {
      logSnippet("probe.ffprobe.logs.noJson", joined);
      return "";
    }
    const slice = joined.slice(start, end + 1);
    return slice.includes('"streams"') ? slice : "";
  } finally {
    ffmpeg.off("log", onLog);
  }
}

/**
 * Probe codecs/dimensions — ffprobe JSON first, then `ffmpeg -i` log parse (reliable in browser WASM).
 */
export async function probeVideoFile(
  ffmpeg: FFmpeg,
  inputName: string,
): Promise<{ probe: VideoFileProbe; method: "ffprobe" | "ffmpeg-io" | "none" }> {
  const json = await ffmpegFfprobeJson(ffmpeg, inputName);
  videoLog("probe.ffprobe.parsed", { jsonChars: json.length, hasStreams: json.includes('"streams"') });
  const fromJson = parseFfprobeJson(json);
  if (fromJson.video) {
    videoLog("probe.ffprobe.hit", {
      video: fromJson.video.codec,
      audio: fromJson.audio?.codec ?? null,
    });
    return { probe: fromJson, method: "ffprobe" };
  }

  videoLog("probe.ffmpeg-io.begin", { inputName });
  const log = await ffmpegIoProbeLog(ffmpeg, inputName);
  videoLog("probe.ffmpeg-io.captured", { lineCount: log.split("\n").length, chars: log.length });
  const fromIo = parseFfmpegIoLog(log);
  if (fromIo.video) {
    videoLog("probe.ffmpeg-io.hit", {
      video: fromIo.video.codec,
      audio: fromIo.audio?.codec ?? null,
    });
    return { probe: fromIo, method: "ffmpeg-io" };
  }

  if (!fromIo.video) {
    logSnippet("probe.ffmpeg-io.miss", log);
  }

  if (fromJson.audio || fromJson.durationSec) {
    return { probe: fromJson, method: "ffprobe" };
  }

  return { probe: fromIo, method: log.trim() ? "ffmpeg-io" : "none" };
}

/** Run `ffmpeg -i` to emit stream metadata to the log callback (fast header read). */
async function ffmpegIoProbeLog(ffmpeg: FFmpeg, inputName: string): Promise<string> {
  const lines: string[] = [];
  const onLog = ({ type, message }: { type: string; message: string }) => {
    if (message) lines.push(message);
    else if (type) lines.push(type);
  };
  ffmpeg.on("log", onLog);
  try {
    // No output file — ffmpeg exits non-zero but prints Input/Stream lines first.
    const code = await ffmpeg.exec(["-hide_banner", "-i", inputName], -1);
    videoLog("probe.ffmpeg-io.exec", { exitCode: code, lineCount: lines.length });
    if (lines.length === 0) {
      videoLogWarn("probe.ffmpeg-io.noLogs", { exitCode: code });
    }
  } catch (err) {
    videoLogWarn("probe.ffmpeg-io.exec.error", {
      error: err instanceof Error ? err.message : String(err),
    });
  } finally {
    ffmpeg.off("log", onLog);
  }
  return lines.join("\n");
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
