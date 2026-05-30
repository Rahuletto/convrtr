import type {
  ConversionHandler,
  ConversionEdge,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { stripExtension } from "@/lib/convert/dataConvert";
import { runVideoMediaConvert } from "@/lib/convert/media/videoMediaConvert";

const AUDIO_IDS = [
  "mp3",
  "wav",
  "ogg",
  "flac",
  "aac",
  "m4a",
  "aiff",
  "au",
  "wma",
  "amr",
  "opus",
  "weba",
  "dss",
];

const VIDEO_IDS = [
  "mp4",
  "webm",
  "mkv",
  "mov",
  "avi",
  "mpeg",
  "3gp",
  "flv",
  "wmv",
  "ts",
];

const edges: ConversionEdge[] = [];

for (const from of AUDIO_IDS) {
  for (const to of AUDIO_IDS) {
    if (from === to) continue;
    edges.push({
      from,
      to,
      cost: 1.5,
      handlerId: "builtin-media",
      lossless: false,
    });
  }
}

for (const from of VIDEO_IDS) {
  for (const to of VIDEO_IDS) {
    if (from === to) continue;
    edges.push({
      from,
      to,
      cost: 2.0, // FFmpeg re-encode
      handlerId: "builtin-media",
      lossless: false,
    });
  }
}

for (const from of VIDEO_IDS) {
  for (const to of AUDIO_IDS) {
    edges.push({
      from,
      to,
      cost: 1.5,
      handlerId: "builtin-media",
      lossless: false,
    });
  }
}

for (const from of VIDEO_IDS) {
  for (const to of ["png", "jpg"]) {
    edges.push({
      from,
      to,
      cost: 2.5,
      handlerId: "builtin-media",
      lossless: false,
    });
  }
}

export const builtinMediaHandler: ConversionHandler = {
  id: "builtin-media",
  label: "Built-in Media",
  edges,

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    const { source, target, options, onProgress } = input;
    const base = stripExtension(input.file.name);

    if (source.kind === "video" || target.kind === "video") {
      return runVideoMediaConvert(input);
    }

    if (source.kind === "audio" && target.kind === "audio") {
      const { decodeAudio } = await import("@/lib/convert/decoders/audio");
      const { encodeAudio } = await import("@/lib/convert/encoders/audio");
      const { mapProgressRange } = await import("@/lib/convert/progress");
      const audioBytes = await decodeAudio(
        input.file,
        mapProgressRange(onProgress, { start: 0, end: 0.55 }),
      );
      const encoded = await encodeAudio(
        audioBytes,
        target,
        options,
        mapProgressRange(onProgress, { start: 0.55, end: 1 }),
      );
      return {
        blob: new Blob([encoded.bytes as unknown as ArrayBuffer], {
          type: target.mime,
        }),
        filename: `${base}.${target.id}`,
        format: lookupFormat(target.id) ?? target,
      };
    }

    throw new Error(`builtin-media: unsupported conversion ${source.id} -> ${target.id}`);
  },
};

export default builtinMediaHandler;
