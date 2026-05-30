/**
 * Hardware-accelerated video re-encode via WebCodecs (ISO-BMFF in → MP4 out).
 */

import { Muxer, ArrayBufferTarget } from "mp4-muxer";
import {
  createFile as createMp4BoxFile,
  type MP4BoxBuffer,
  type Sample,
} from "mp4box";

import type { VideoFileProbe } from "@/lib/convert/media/videoProbe";
import { isIsoBmffContainer } from "@/lib/convert/media/videoProbe";
import type { FfmpegProgressFn } from "@/lib/convert/encoders/ffmpeg";

type ExtractedTrack = {
  codec: string;
  width: number;
  height: number;
  timescale: number;
  nbSamples: number;
  description?: ArrayBuffer;
  samples: Array<{
    data: Uint8Array;
    is_sync: boolean;
    cts: number;
    duration: number;
    timescale: number;
  }>;
};

const WEBCODECS_VIDEO_IN = new Set(["h264", "hevc", "vp9", "vp8", "av1"]);

function codecStringForTrack(track: ExtractedTrack): string | null {
  const c = track.codec.toLowerCase();
  if (c.startsWith("avc1") || c.startsWith("avc3")) return track.codec;
  if (c.startsWith("hvc1") || c.startsWith("hev1")) return track.codec;
  if (c.startsWith("vp09")) return track.codec;
  if (c.startsWith("vp08") || c === "vp8") return "vp8";
  if (c.startsWith("av01")) return track.codec;
  return null;
}

const H264_ENCODER_CODEC = "avc1.4D4028";

export function canTryWebCodecsTranscode(
  probe: VideoFileProbe,
  sourceId: string,
  targetId: string,
  options?: { resolution?: string },
  limits?: { fileSizeBytes?: number; maxBytes?: number },
): boolean {
  if (typeof VideoDecoder === "undefined" || typeof VideoEncoder === "undefined") {
    return false;
  }
  const maxBytes = limits?.maxBytes ?? 80 * 1024 * 1024;
  const size = limits?.fileSizeBytes ?? 0;
  if (size > maxBytes) return false;
  if (options?.resolution && options.resolution !== "original") {
    return false;
  }
  if (targetId !== "mp4") return false;
  if (!isIsoBmffContainer(sourceId)) return false;
  if (!probe.video) return false;
  if (!WEBCODECS_VIDEO_IN.has(probe.video.codec)) return false;
  return true;
}

export async function transcodeVideoWithWebCodecs(
  fileBytes: Uint8Array,
  probe: VideoFileProbe,
  onProgress?: FfmpegProgressFn,
): Promise<Uint8Array | null> {
  if (!probe.video) return null;

  try {
    const track = await extractVideoTrack(fileBytes);
    if (!track || track.samples.length === 0) return null;

    const decoderCodec = codecStringForTrack(track);
    if (!decoderCodec) return null;

    const decoderConfig: VideoDecoderConfig = {
      codec: decoderCodec,
      codedWidth: track.width,
      codedHeight: track.height,
    };
    if (track.description) {
      decoderConfig.description = track.description;
    }

    const decoderSupported = await VideoDecoder.isConfigSupported(decoderConfig);
    const encoderSupported = await VideoEncoder.isConfigSupported({
      codec: H264_ENCODER_CODEC,
      width: track.width,
      height: track.height,
      bitrate: 4_000_000,
      framerate: 30,
    });
    if (!decoderSupported.supported || !encoderSupported.supported) {
      return null;
    }

    return await transcodeSamples(track, decoderConfig, onProgress);
  } catch {
    return null;
  }
}

async function transcodeSamples(
  track: ExtractedTrack,
  decoderConfig: VideoDecoderConfig,
  onProgress?: FfmpegProgressFn,
): Promise<Uint8Array | null> {
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: "avc", width: track.width, height: track.height },
    fastStart: "in-memory",
  });

  let encodeError: Error | null = null;
  let decoded = 0;
  const total = track.samples.length;

  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      muxer.addVideoChunk(chunk, meta);
    },
    error: (e) => {
      encodeError = e;
    },
  });

  encoder.configure({
    codec: H264_ENCODER_CODEC,
    width: track.width,
    height: track.height,
    bitrate: 4_000_000,
    framerate: 30,
  });

  const decoder = new VideoDecoder({
    output: (frame) => {
      if (encodeError) {
        frame.close();
        return;
      }
      encoder.encode(frame, { keyFrame: decoded % 60 === 0 });
      frame.close();
      decoded++;
      if (onProgress && total > 0) {
        onProgress(Math.min(0.95, decoded / total));
      }
    },
    error: (e) => {
      encodeError = e;
    },
  });

  decoder.configure(decoderConfig);

  for (const sample of track.samples) {
    if (encodeError) break;
    const tsUs = Math.round((sample.cts / sample.timescale) * 1_000_000);
    const durUs = Math.round((sample.duration / sample.timescale) * 1_000_000);
    decoder.decode(
      new EncodedVideoChunk({
        type: sample.is_sync ? "key" : "delta",
        timestamp: tsUs,
        duration: durUs > 0 ? durUs : undefined,
        data: sample.data,
      }),
    );
  }

  await decoder.flush();
  await encoder.flush();
  decoder.close();
  encoder.close();

  if (encodeError) return null;

  muxer.finalize();
  onProgress?.(1);
  return new Uint8Array(target.buffer);
}

function extractVideoTrack(fileBytes: Uint8Array): Promise<ExtractedTrack | null> {
  return new Promise((resolve, reject) => {
    const mp4boxfile = createMp4BoxFile();
    const collected: ExtractedTrack["samples"] = [];
    let result: ExtractedTrack | null = null;

    mp4boxfile.onError = (e: string) => reject(new Error(e));

    mp4boxfile.onReady = (info: {
      tracks: Array<{
        id: number;
        codec: string;
        video?: { width: number; height: number };
        timescale: number;
        nb_samples: number;
        avcDecoderConfigRecord?: ArrayBuffer;
        hevcDecoderConfigRecord?: ArrayBuffer;
      }>;
    }) => {
      const trak = info.tracks.find((t) => t.video);
      if (!trak) {
        resolve(null);
        return;
      }

      result = {
        codec: trak.codec,
        width: trak.video?.width ?? 0,
        height: trak.video?.height ?? 0,
        timescale: trak.timescale,
        nbSamples: trak.nb_samples,
        description: trak.avcDecoderConfigRecord ?? trak.hevcDecoderConfigRecord,
        samples: collected,
      };

      mp4boxfile.setExtractionOptions(trak.id, null, { nbSamples: trak.nb_samples });
      mp4boxfile.start();
    };

    mp4boxfile.onSamples = (_id: number, _user: unknown, samples: Sample[]) => {
      for (const s of samples) {
        if (!s.data) continue;
        collected.push({
          data: s.data,
          is_sync: s.is_sync,
          cts: s.cts,
          duration: s.duration,
          timescale: s.timescale,
        });
      }
      if (result && collected.length >= result.nbSamples) {
        result.samples = collected;
        resolve(result);
      }
    };

    const buf = fileBytes.buffer.slice(
      fileBytes.byteOffset,
      fileBytes.byteOffset + fileBytes.byteLength,
    ) as MP4BoxBuffer;
    buf.fileStart = 0;
    mp4boxfile.appendBuffer(buf);
    mp4boxfile.flush();

    setTimeout(() => {
      if (result && collected.length > 0) {
        result.samples = collected;
        resolve(result);
      } else if (!result) {
        resolve(null);
      }
    }, 5000);
  });
}
