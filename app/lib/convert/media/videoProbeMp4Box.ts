/**
 * Probe ISO-BMFF (MP4/MOV) from the browser File API via MP4Box — no WASM copy required.
 * Reads head + tail so moov-at-end (common for camera/iPhone MOV) still works.
 */

import { createFile, type MP4BoxBuffer } from "mp4box";

import {
  isIsoBmffContainer,
  normalizeAudioCodec,
  normalizeVideoCodec,
  type VideoFileProbe,
} from "@/lib/convert/media/videoProbe";
import { videoLog, videoLogWarn } from "@/lib/convert/media/videoLog";

const HEAD_BYTES = 16 * 1024 * 1024;
const TAIL_BYTES = 80 * 1024 * 1024;
const CHUNK_BYTES = 32 * 1024 * 1024;
const PROBE_TIMEOUT_MS = 120_000;

type Mp4TrackInfo = {
  codec?: string;
  video?: { width: number; height: number };
  audio?: { sample_rate: number; channel_count: number };
  timescale: number;
  duration: number;
};

type Mp4ReadyInfo = {
  duration: number;
  timescale: number;
  tracks: Mp4TrackInfo[];
};

function fourCcToVideoCodec(codec: string): string | null {
  const c = codec.toLowerCase();
  if (c.startsWith("avc1") || c.startsWith("avc3")) return "h264";
  if (c.startsWith("hvc1") || c.startsWith("hev1")) return "hevc";
  if (c.startsWith("vp09") || c.startsWith("vp08")) return "vp9";
  if (c.startsWith("vp08")) return "vp8";
  if (c.startsWith("av01")) return "av1";
  if (c.startsWith("mp4v")) return "mpeg4";
  if (
    c.startsWith("apch") ||
    c.startsWith("apcn") ||
    c.startsWith("apcs") ||
    c.startsWith("apco") ||
    c.startsWith("ap4h") ||
    c.startsWith("ap4x")
  ) {
    return "prores";
  }
  return normalizeVideoCodec(c.split(".")[0]);
}

function fourCcToAudioCodec(codec: string): string | null {
  const c = codec.toLowerCase();
  if (c.startsWith("mp4a")) return "aac";
  if (c.startsWith("alac")) return "alac";
  if (c.startsWith("ac-3") || c === "ac3") return "ac3";
  if (c.startsWith("ec-3") || c === "eac3") return "eac3";
  if (c.startsWith(".mp3") || c.startsWith("mp3")) return "mp3";
  if (c.startsWith("opus")) return "opus";
  if (c.startsWith("flac")) return "flac";
  return normalizeAudioCodec(c.split(".")[0]);
}

function mapMp4BoxReady(info: Mp4ReadyInfo): VideoFileProbe {
  let video: VideoFileProbe["video"] = null;
  let audio: VideoFileProbe["audio"] = null;

  for (const t of info.tracks) {
    if (t.video && !video && t.codec) {
      const codec = fourCcToVideoCodec(t.codec);
      if (codec) {
        video = {
          codec,
          width: t.video.width,
          height: t.video.height,
        };
      }
    }
    if (t.audio && !audio && t.codec) {
      const codec = fourCcToAudioCodec(t.codec);
      if (codec) {
        audio = {
          codec,
          channels: t.audio.channel_count ?? 2,
        };
      }
    }
  }

  const durationSec =
    info.timescale > 0 ? info.duration / info.timescale : null;

  return { video, audio, durationSec };
}

async function appendSlice(
  mp4: ReturnType<typeof createFile>,
  file: File,
  start: number,
  end: number,
): Promise<void> {
  const slice = file.slice(start, end);
  const raw = await slice.arrayBuffer();
  // MP4Box.appendBuffer expects ArrayBuffer + fileStart (not Uint8Array).
  const buf = raw.slice(0) as MP4BoxBuffer;
  buf.fileStart = start;
  mp4.appendBuffer(buf);
}

/**
 * Probe MP4/MOV from disk using only head/tail reads (fast for large files).
 */
export function probeVideoFileFromContainer(
  file: File,
  sourceId: string,
): Promise<VideoFileProbe | null> {
  if (!isIsoBmffContainer(sourceId)) {
    videoLog("probe.mp4box.skip", { sourceId, reason: "not ISO container id" });
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const mp4 = createFile();
    let settled = false;

    const done = (probe: VideoFileProbe | null, reason: string) => {
      if (settled) return;
      settled = true;
      videoLog("probe.mp4box.settle", {
        reason,
        ok: Boolean(probe?.video),
        summary: probe
          ? `${probe.video?.codec ?? "no-v"} / ${probe.audio?.codec ?? "no-a"}`
          : "null",
      });
      resolve(probe);
    };

    const timeout = setTimeout(() => {
      videoLogWarn("probe.mp4box.timeout", { ms: PROBE_TIMEOUT_MS });
      done(null, "timeout");
    }, PROBE_TIMEOUT_MS);

    mp4.onError = (module: string, message: string) => {
      videoLogWarn("probe.mp4box.error", { module, message });
      clearTimeout(timeout);
      done(null, "onError");
    };
    mp4.onReady = (info: Mp4ReadyInfo) => {
      clearTimeout(timeout);
      const codecs = info.tracks.map((t) => t.codec).filter(Boolean);
      videoLog("probe.mp4box.onReady", {
        trackCount: info.tracks.length,
        codecs,
        duration: info.timescale > 0 ? info.duration / info.timescale : null,
      });
      const probe = mapMp4BoxReady(info);
      done(probe.video ? probe : null, probe.video ? "onReady" : "onReady-no-video");
    };

    void (async () => {
      try {
        const size = file.size;
        const headEnd = Math.min(HEAD_BYTES, size);
        videoLog("probe.mp4box.read.head", { bytes: headEnd });
        await appendSlice(mp4, file, 0, headEnd);

        if (size > headEnd && !settled) {
          const tailStart = Math.max(headEnd, size - TAIL_BYTES);
          if (tailStart > headEnd) {
            videoLog("probe.mp4box.read.tail", { from: tailStart, to: size });
            await appendSlice(mp4, file, tailStart, size);
          }
        }

        mp4.flush();
        videoLog("probe.mp4box.flush", { after: "head+tail" });

        if (!settled && size > headEnd + TAIL_BYTES) {
          videoLog("probe.mp4box.scan.middle", {
            gapBytes: size - headEnd - TAIL_BYTES,
          });
          for (let start = headEnd; start < size && !settled; start += CHUNK_BYTES) {
            const end = Math.min(start + CHUNK_BYTES, size);
            if (end <= headEnd || start >= size - TAIL_BYTES) continue;
            await appendSlice(mp4, file, start, end);
          }
          mp4.flush();
          videoLog("probe.mp4box.flush", { after: "middle" });
        }
      } catch (err) {
        clearTimeout(timeout);
        videoLogWarn("probe.mp4box.exception", {
          error: err instanceof Error ? err.message : String(err),
        });
        done(null, "exception");
      }
    })();
  });
}
