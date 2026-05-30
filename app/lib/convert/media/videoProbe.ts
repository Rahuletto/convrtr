/**
 * FFprobe JSON types and helpers for video conversion strategy.
 */

export interface FfprobeStream {
  codec_type?: string;
  codec_name?: string;
  codec_tag_string?: string;
  width?: number;
  height?: number;
  channels?: number;
  pix_fmt?: string;
}

export interface FfprobeFormat {
  format_name?: string;
  duration?: string;
  size?: string;
}

export interface FfprobeResult {
  streams?: FfprobeStream[];
  format?: FfprobeFormat;
}

export interface VideoStreamProbe {
  codec: string;
  width: number;
  height: number;
}

export interface AudioStreamProbe {
  codec: string;
  channels: number;
}

export interface VideoFileProbe {
  video: VideoStreamProbe | null;
  audio: AudioStreamProbe | null;
  durationSec: number | null;
}

/** Normalize ffprobe codec_name to a canonical id. */
export function normalizeVideoCodec(name: string | undefined): string | null {
  if (!name) return null;
  const n = name.toLowerCase();
  if (n === "h264" || n === "avc1") return "h264";
  if (n === "hevc" || n === "h265") return "hevc";
  if (n === "vp9") return "vp9";
  if (n === "vp8") return "vp8";
  if (n === "av1") return "av1";
  if (n === "mpeg4" || n === "msmpeg4v3") return "mpeg4";
  if (n === "mpeg2video" || n === "mpeg2") return "mpeg2";
  if (n === "prores" || n.startsWith("prores_")) return "prores";
  if (n === "dvvideo" || n === "dv") return "dv";
  if (n === "wmv3" || n === "wmv2" || n === "wmv1") return "wmv";
  if (n === "flv1") return "flv";
  if (n === "theora") return "theora";
  return n;
}

export function normalizeAudioCodec(name: string | undefined): string | null {
  if (!name) return null;
  const n = name.toLowerCase();
  if (n === "aac") return "aac";
  if (n === "mp3") return "mp3";
  if (n === "ac3") return "ac3";
  if (n === "eac3") return "eac3";
  if (n === "opus") return "opus";
  if (n === "vorbis") return "vorbis";
  if (n === "flac") return "flac";
  if (n === "alac") return "alac";
  if (n === "pcm_s16le" || n === "pcm_s24le" || n === "pcm_s32le") return "pcm";
  if (n.startsWith("pcm_")) return "pcm";
  return n;
}

export function parseFfprobeJson(raw: string): VideoFileProbe {
  let parsed: FfprobeResult;
  try {
    parsed = JSON.parse(raw) as FfprobeResult;
  } catch {
    return { video: null, audio: null, durationSec: null };
  }

  const streams = parsed.streams ?? [];
  let video: VideoStreamProbe | null = null;
  let audio: AudioStreamProbe | null = null;

  for (const s of streams) {
    if (s.codec_type === "video" && !video) {
      const codec = normalizeVideoCodec(s.codec_name);
      if (codec) {
        video = {
          codec,
          width: s.width ?? 0,
          height: s.height ?? 0,
        };
      }
    }
    if (s.codec_type === "audio" && !audio) {
      const codec = normalizeAudioCodec(s.codec_name);
      if (codec) {
        audio = {
          codec,
          channels: s.channels ?? 2,
        };
      }
    }
  }

  const dur = parsed.format?.duration ? parseFloat(parsed.format.duration) : NaN;
  const durationSec = Number.isFinite(dur) ? dur : null;

  return { video, audio, durationSec };
}

/**
 * Parse `ffmpeg -i` stderr/stdout (stream info is printed even when ffmpeg exits with an error).
 */
export function parseFfmpegIoLog(log: string): VideoFileProbe {
  let video: VideoStreamProbe | null = null;
  let audio: AudioStreamProbe | null = null;
  let durationSec: number | null = null;

  const durMatch = log.match(/Duration:\s*(\d{2}):(\d{2}):(\d{2}\.\d+)/);
  if (durMatch) {
    const h = parseInt(durMatch[1], 10);
    const m = parseInt(durMatch[2], 10);
    const s = parseFloat(durMatch[3]);
    durationSec = h * 3600 + m * 60 + s;
  }

  for (const line of log.split("\n")) {
    const videoMatch = line.match(/Stream #\d+:\d+[^:]*: Video: (\S+)/);
    if (videoMatch && !video) {
      const codec = normalizeVideoCodec(videoMatch[1]);
      if (codec) {
        const dim = line.match(/, (\d{2,5})x(\d{2,5})/);
        video = {
          codec,
          width: dim ? parseInt(dim[1], 10) : 0,
          height: dim ? parseInt(dim[2], 10) : 0,
        };
      }
    }

    const audioMatch = line.match(/Stream #\d+:\d+[^:]*: Audio: (\S+)/);
    if (audioMatch && !audio) {
      const codec = normalizeAudioCodec(audioMatch[1]);
      if (codec) {
        const ch = line.match(/, (\d+) channels/);
        const stereo = line.includes("stereo");
        audio = {
          codec,
          channels: ch ? parseInt(ch[1], 10) : stereo ? 2 : 2,
        };
      }
    }
  }

  return { video, audio, durationSec };
}

/** ISO-BMFF containers that mp4box can demux for WebCodecs. */
export function isIsoBmffContainer(sourceId: string): boolean {
  return sourceId === "mp4" || sourceId === "mov" || sourceId === "m4v";
}
