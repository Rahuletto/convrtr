/**
 * Tiered video→video conversion:
 * 1. Remux (stream copy) — fastest
 * 2. WebCodecs HW transcode (ISO in → MP4 out) — fast when supported
 * 3. FFmpeg WASM full re-encode — fallback
 */

import type { FFmpeg } from "@ffmpeg/ffmpeg";

import {
  getEncoderFFmpeg,
  ffmpegExecRead,
  probeVideoFile,
  type FfmpegProgressFn,
} from "@/lib/convert/encoders/ffmpeg";
import { buildReencodeFfmpegArgs } from "@/lib/convert/media/videoFfmpegEncode";
import { loadVideoFileBytes } from "@/lib/convert/media/videoFileBytes";
import { videoLog, videoLogWarn } from "@/lib/convert/media/videoLog";
import type { VideoFileProbe } from "@/lib/convert/media/videoProbe";
import { probeVideoFileFromContainer } from "@/lib/convert/media/videoProbeMp4Box";
import {
  buildOptimisticRemuxArgs,
  buildRemuxFfmpegArgs,
  canOptimisticRemux,
  getRemuxPlan,
} from "@/lib/convert/media/videoRemuxPlan";
import {
  canTryWebCodecsTranscode,
  transcodeVideoWithWebCodecs,
} from "@/lib/convert/media/videoWebCodecs";
import type { FormatSpec } from "@/lib/convert/formats";
import type { BytesIR } from "@/lib/convert/ir";

export type VideoConvertTier = "remux" | "webcodecs" | "reencode" | "remux-failed";

export type ProbeMethod = "mp4box" | "ffprobe" | "ffmpeg-io" | "none";

const WEBCODECS_MAX_BYTES = 80 * 1024 * 1024;

function probeSummary(probe: VideoFileProbe): string {
  const v = probe.video ? `${probe.video.codec} ${probe.video.width}x${probe.video.height}` : "no video";
  const a = probe.audio ? probe.audio.codec : "no audio";
  return `${v}, audio=${a}`;
}

export async function convertVideoToVideoTiered(
  file: File,
  sourceId: string,
  target: FormatSpec,
  options?: { resolution?: string },
  onProgress?: FfmpegProgressFn,
): Promise<BytesIR> {
  const t0 = performance.now();
  videoLog("start", {
    sourceId,
    targetId: target.id,
    fileName: file.name,
    fileSizeMB: Math.round((file.size / 1024 / 1024) * 10) / 10,
    resolution: options?.resolution ?? "original",
  });

  let probeMethod: ProbeMethod = "none";
  let probe: VideoFileProbe = { video: null, audio: null, durationSec: null };

  videoLog("probe.mp4box.begin", { sourceId });
  const tMp4 = performance.now();
  const containerProbe = await probeVideoFileFromContainer(file, sourceId);
  videoLog("probe.mp4box.done", {
    ms: Math.round(performance.now() - tMp4),
    ok: Boolean(containerProbe?.video),
    summary: containerProbe ? probeSummary(containerProbe) : "null",
  });
  if (containerProbe?.video) {
    probe = containerProbe;
    probeMethod = "mp4box";
  }

  const tWasmLoad = performance.now();
  const ffmpeg = await getEncoderFFmpeg();
  videoLog("ffmpeg.loaded", { ms: Math.round(performance.now() - tWasmLoad) });

  const ext = file.name.split(".").pop() || "video";
  const inputName = `input_${Date.now()}.${ext}`;
  const outputName = `output_${Date.now()}.${target.id}`;

  const tWrite = performance.now();
  const fileBytes = await loadVideoFileBytes(file);
  await ffmpeg.writeFile(inputName, fileBytes);
  videoLog("ffmpeg.writeFile.done", {
    inputName,
    bytes: fileBytes.byteLength,
    ms: Math.round(performance.now() - tWrite),
  });

  try {
    if (!probe.video) {
      videoLog("probe.wasm.begin", { inputName });
      const tWasmProbe = performance.now();
      const wasmProbe = await probeVideoFile(ffmpeg, inputName);
      probe = wasmProbe.probe;
      probeMethod = wasmProbe.method;
      videoLog("probe.wasm.done", {
        ms: Math.round(performance.now() - tWasmProbe),
        method: wasmProbe.method,
        summary: probeSummary(probe),
      });
    } else {
      videoLog("probe.wasm.skip", "already have mp4box probe");
    }

    if (!probe.video) {
      videoLogWarn("probe.all.failed", {
        method: probeMethod,
        fileSizeMB: Math.round(file.size / 1024 / 1024),
        willReencode: true,
      });
    }

    const remuxPlan = getRemuxPlan(probe, target.id, options);
    videoLog("remux.plan", {
      plan: remuxPlan
        ? { mode: remuxPlan.mode, hevcMp4Tag: remuxPlan.hevcMp4Tag, hasAudio: remuxPlan.hasAudio }
        : null,
      probeMethod,
      summary: probeSummary(probe),
    });

    if (remuxPlan) {
      const args = buildRemuxFfmpegArgs(inputName, outputName, target.id, remuxPlan, {
        fileSizeBytes: file.size,
      });
      videoLog("remux.exec.begin", { args: args.join(" ") });
      const tRemux = performance.now();
      try {
        const bytes = await ffmpegExecRead(ffmpeg, args, outputName, onProgress);
        videoLog("remux.exec.ok", {
          ms: Math.round(performance.now() - tRemux),
          outBytes: bytes.byteLength,
          totalMs: Math.round(performance.now() - t0),
        });
        return { kind: "bytes", bytes, mime: target.mime };
      } catch (err) {
        videoLogWarn("remux.exec.failed", {
          ms: Math.round(performance.now() - tRemux),
          error: err instanceof Error ? err.message : String(err),
        });
      }
    } else if (probe.video) {
      videoLogWarn("remux.skipped", {
        reason: "codec/target not compatible for stream copy",
        summary: probeSummary(probe),
        targetId: target.id,
      });
    } else if (canOptimisticRemux(sourceId, target.id, options)) {
      const args = buildOptimisticRemuxArgs(inputName, outputName, target.id, file.size);
      videoLog("remux.optimistic.begin", { args: args.join(" ") });
      const tOpt = performance.now();
      try {
        const bytes = await ffmpegExecRead(ffmpeg, args, outputName, onProgress);
        videoLog("remux.optimistic.ok", {
          ms: Math.round(performance.now() - tOpt),
          outBytes: bytes.byteLength,
          totalMs: Math.round(performance.now() - t0),
        });
        return { kind: "bytes", bytes, mime: target.mime };
      } catch (err) {
        videoLogWarn("remux.optimistic.failed", {
          ms: Math.round(performance.now() - tOpt),
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const wcOk = canTryWebCodecsTranscode(probe, sourceId, target.id, options, {
      fileSizeBytes: file.size,
      maxBytes: WEBCODECS_MAX_BYTES,
    });
    videoLog("webcodecs.check", {
      allowed: wcOk,
      fileSizeMB: Math.round(file.size / 1024 / 1024),
      maxMB: WEBCODECS_MAX_BYTES / 1024 / 1024,
    });

    if (wcOk) {
      const tWc = performance.now();
      videoLog("webcodecs.begin");
      const wcVideo = await transcodeVideoWithWebCodecs(
        fileBytes instanceof Uint8Array ? fileBytes : new Uint8Array(fileBytes),
        probe,
        (r) => onProgress?.(r * 0.85),
      );
      if (wcVideo) {
        const merged = await mergeWebCodecsVideoWithSourceAudio(
          ffmpeg,
          inputName,
          wcVideo,
          outputName,
          probe,
          (r) => onProgress?.(0.85 + r * 0.15),
        );
        if (merged) {
          videoLog("webcodecs.ok", {
            ms: Math.round(performance.now() - tWc),
            outBytes: merged.byteLength,
            totalMs: Math.round(performance.now() - t0),
          });
          return { kind: "bytes", bytes: merged, mime: target.mime };
        }
      }
      videoLogWarn("webcodecs.failed", { ms: Math.round(performance.now() - tWc) });
    }

    const args = buildReencodeFfmpegArgs(inputName, outputName, target, options);
    videoLog("reencode.exec.begin", { args: args.join(" ") });
    const tEnc = performance.now();
    const bytes = await ffmpegExecRead(ffmpeg, args, outputName, onProgress);
    videoLog("reencode.exec.ok", {
      ms: Math.round(performance.now() - tEnc),
      outBytes: bytes.byteLength,
      totalMs: Math.round(performance.now() - t0),
    });
    return { kind: "bytes", bytes, mime: target.mime };
  } finally {
    try {
      await ffmpeg.deleteFile(inputName);
    } catch {}
    try {
      await ffmpeg.deleteFile(outputName);
    } catch {}
  }
}

/** Mux WebCodecs video-only MP4 with audio stream-copied from the source. */
async function mergeWebCodecsVideoWithSourceAudio(
  ffmpeg: FFmpeg,
  inputName: string,
  videoOnlyMp4: Uint8Array,
  outputName: string,
  probe: { audio: unknown },
  onProgress?: FfmpegProgressFn,
): Promise<Uint8Array | null> {
  const vidOnlyName = `wc_v_${Date.now()}.mp4`;

  try {
    await ffmpeg.writeFile(vidOnlyName, videoOnlyMp4);

    if (!probe.audio) {
      return videoOnlyMp4.byteLength > 0 ? videoOnlyMp4 : null;
    }

    const audName = `wc_a_${Date.now()}.m4a`;
    try {
      await ffmpegExecRead(
        ffmpeg,
        ["-i", inputName, "-vn", "-c:a", "copy", audName],
        audName,
        undefined,
        { start: 0, end: 0.4 },
      );
      const bytes = await ffmpegExecRead(
        ffmpeg,
        [
          "-i",
          vidOnlyName,
          "-i",
          audName,
          "-c",
          "copy",
          "-movflags",
          "+faststart",
          outputName,
        ],
        outputName,
        onProgress,
        { start: 0.4, end: 1 },
      );
      return bytes;
    } finally {
      try {
        await ffmpeg.deleteFile(audName);
      } catch {}
    }
  } catch {
    return null;
  } finally {
    try {
      await ffmpeg.deleteFile(vidOnlyName);
    } catch {}
  }
}
