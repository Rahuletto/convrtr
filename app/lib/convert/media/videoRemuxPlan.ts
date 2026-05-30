/**
 * Decide whether ffmpeg can remux (stream copy) instead of full re-encode.
 */

import type { VideoFileProbe } from "@/lib/convert/media/videoProbe";

export type RemuxPlan = {
  /** Full stream copy — fastest path. */
  mode: "copy-all" | "copy-video-encode-audio";
  /** Apply hvc1 tag when copying HEVC into MP4 (Apple/browser compatibility). */
  hevcMp4Tag?: boolean;
  hasAudio: boolean;
};

type TargetVideoRule = {
  codecs: Set<string>;
  hevcTag?: boolean;
};

type TargetAudioRule = {
  copyCodecs: Set<string>;
  /** If audio codec isn't copyable, transcode to this for remux (still no video re-encode). */
  transcodeTo?: "aac" | "mp3";
};

const TARGET_VIDEO: Record<string, TargetVideoRule> = {
  mp4: { codecs: new Set(["h264", "hevc", "mpeg4", "av1"]), hevcTag: true },
  mov: { codecs: new Set(["h264", "hevc", "mpeg4", "prores", "dv"]) },
  mkv: {
    codecs: new Set([
      "h264",
      "hevc",
      "vp9",
      "vp8",
      "av1",
      "mpeg4",
      "mpeg2",
      "prores",
      "theora",
      "wmv",
      "flv",
    ]),
  },
  webm: { codecs: new Set(["vp9", "vp8", "av1"]) },
  avi: { codecs: new Set(["mpeg4", "h264"]) },
  mpeg: { codecs: new Set(["mpeg2", "mpeg4"]) },
  ts: { codecs: new Set(["h264", "hevc", "mpeg2", "mpeg4"]) },
  "3gp": { codecs: new Set(["h264", "mpeg4"]) },
  flv: { codecs: new Set(["flv", "h264"]) },
  wmv: { codecs: new Set(["wmv"]) },
};

const TARGET_AUDIO: Record<string, TargetAudioRule> = {
  mp4: { copyCodecs: new Set(["aac", "mp3", "ac3", "eac3"]), transcodeTo: "aac" },
  mov: { copyCodecs: new Set(["aac", "mp3", "pcm", "alac", "flac", "ac3"]), transcodeTo: "aac" },
  mkv: {
    copyCodecs: new Set(["aac", "mp3", "opus", "vorbis", "flac", "pcm", "ac3", "eac3"]),
  },
  webm: { copyCodecs: new Set(["opus", "vorbis"]), transcodeTo: undefined },
  avi: { copyCodecs: new Set(["mp3", "pcm"]), transcodeTo: "mp3" },
  mpeg: { copyCodecs: new Set(["mp3", "aac", "ac3"]), transcodeTo: "mp3" },
  ts: { copyCodecs: new Set(["aac", "mp3", "ac3"]), transcodeTo: "aac" },
  "3gp": { copyCodecs: new Set(["aac"]), transcodeTo: "aac" },
  flv: { copyCodecs: new Set(["mp3", "aac"]), transcodeTo: "mp3" },
  wmv: { copyCodecs: new Set(["wmv", "aac"]), transcodeTo: undefined },
};

/**
 * Returns a remux plan when streams can be copied (or audio-only transcode) into the target.
 * Returns null when a full video re-encode is required.
 */
export function getRemuxPlan(
  probe: VideoFileProbe,
  targetId: string,
  options?: { resolution?: string },
): RemuxPlan | null {
  if (options?.resolution && options.resolution !== "original") {
    return null;
  }
  if (!probe.video) return null;

  const videoRule = TARGET_VIDEO[targetId];
  const audioRule = TARGET_AUDIO[targetId];
  if (!videoRule) return null;

  if (!videoRule.codecs.has(probe.video.codec)) {
    return null;
  }

  const hevcMp4Tag =
    Boolean(videoRule.hevcTag) && probe.video.codec === "hevc" && (targetId === "mp4" || targetId === "mov");

  if (!probe.audio) {
    return { mode: "copy-all", hevcMp4Tag, hasAudio: false };
  }

  if (!audioRule) {
    return { mode: "copy-all", hevcMp4Tag, hasAudio: true };
  }

  if (audioRule.copyCodecs.has(probe.audio.codec)) {
    return { mode: "copy-all", hevcMp4Tag, hasAudio: true };
  }

  if (audioRule.transcodeTo) {
    return { mode: "copy-video-encode-audio", hevcMp4Tag, hasAudio: true };
  }

  return null;
}

/** Above this size, skip +faststart (extra full-file pass in WASM; still remux/copy). */
export const REMUX_FASTSTART_MAX_BYTES = 100 * 1024 * 1024;

export function buildRemuxFfmpegArgs(
  inputName: string,
  outputName: string,
  targetId: string,
  plan: RemuxPlan,
  opts?: { fileSizeBytes?: number },
): string[] {
  const args = ["-i", inputName, "-map", "0:v:0"];

  if (plan.hasAudio) {
    args.push("-map", "0:a:0");
  }

  args.push("-c:v", "copy");
  if (plan.hevcMp4Tag) {
    args.push("-tag:v", "hvc1");
  }

  if (plan.mode === "copy-all") {
    args.push("-c:a", "copy");
  } else {
    const audioRule = TARGET_AUDIO[targetId];
    const codec = audioRule?.transcodeTo ?? "aac";
    args.push("-c:a", codec);
    if (codec === "aac") args.push("-b:a", "128k");
    if (codec === "mp3") args.push("-b:a", "192k");
  }

  const size = opts?.fileSizeBytes ?? 0;
  const useFaststart =
    (targetId === "mp4" || targetId === "mov") &&
    (size === 0 || size <= REMUX_FASTSTART_MAX_BYTES);
  if (useFaststart) {
    args.push("-movflags", "+faststart");
  }

  args.push(outputName);
  return args;
}

/** Try stream copy without probe (mov/mp4 → mp4) when metadata probes fail. */
export function canOptimisticRemux(
  sourceId: string,
  targetId: string,
  options?: { resolution?: string },
): boolean {
  if (options?.resolution && options.resolution !== "original") {
    return false;
  }
  const isoIn = sourceId === "mov" || sourceId === "mp4" || sourceId === "m4v";
  const isoOut =
    targetId === "mp4" || targetId === "mov" || targetId === "mkv" || targetId === "m4v";
  return isoIn && isoOut;
}

export function buildOptimisticRemuxArgs(
  inputName: string,
  outputName: string,
  targetId: string,
  fileSizeBytes: number,
): string[] {
  const args = ["-i", inputName, "-c", "copy"];
  const useFaststart =
    (targetId === "mp4" || targetId === "mov") &&
    fileSizeBytes <= REMUX_FASTSTART_MAX_BYTES;
  if (useFaststart) {
    args.push("-movflags", "+faststart");
  }
  args.push(outputName);
  return args;
}
