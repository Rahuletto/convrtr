/**
 * Full FFmpeg WASM re-encode args (tier 3 fallback).
 */

import type { FormatSpec } from "@/lib/convert/formats";

export function buildReencodeFfmpegArgs(
  inputName: string,
  outputName: string,
  target: FormatSpec,
  options?: { resolution?: string },
): string[] {
  const args = ["-i", inputName];

  if (options?.resolution && options.resolution !== "original") {
    const height = parseInt(options.resolution.replace("p", ""), 10);
    if (!isNaN(height)) {
      args.push("-vf", `scale=-2:${height}`);
    }
  }

  if (target.id === "mp4") {
    args.push("-c:v", "libx264", "-preset", "fast", "-crf", "22", "-c:a", "aac", "-b:a", "128k");
  } else if (target.id === "webm") {
    args.push("-c:v", "libvpx", "-crf", "10", "-b:v", "1M", "-c:a", "libvorbis", "-b:a", "128k");
  } else if (target.id === "mov") {
    args.push("-c:v", "prores", "-profile:v", "1", "-c:a", "pcm_s16le");
  } else if (target.id === "mkv") {
    args.push("-c:v", "libx264", "-preset", "fast", "-c:a", "aac");
  } else if (target.id === "avi") {
    args.push("-c:v", "mpeg4", "-q:v", "4", "-c:a", "mp3");
  } else if (target.id === "3gp") {
    args.push("-c:v", "mpeg4", "-c:a", "aac", "-b:a", "128k");
  } else {
    args.push("-preset", "fast");
  }

  if (target.id === "mp4" || target.id === "mov") {
    args.push("-movflags", "+faststart");
  }

  args.push(outputName);
  return args;
}
