import type { ConvertOptions, HandlerOutput } from "../core/types";
import type { FormatSpec } from "../formats";

interface ConvertRequest {
  id: number;
  handlerId: string;
  sourceId: string;
  targetId: string;
  sourceMime: string;
  targetMime: string;
  filename: string;
  bytes: ArrayBuffer;
  options?: ConvertOptions;
}

interface ConvertSuccess {
  id: number;
  ok: true;
  filename: string;
  mime: string;
  bytes: ArrayBuffer;
  formatId: string;
}

interface ConvertFailure {
  id: number;
  ok: false;
  error: string;
}

const HANDLER_MAP: Record<
  string,
  () => Promise<{
    default: {
      convert: (input: {
        file: File;
        source: FormatSpec;
        target: FormatSpec;
        options?: ConvertOptions;
      }) => Promise<HandlerOutput>;
    };
  }>
> = {
  "raw-decoder": () => import("../handlers/rawDecoder"),
  "builtin-image": () => import("../handlers/builtinImage"),
  "builtin-media": () => import("../handlers/builtinMedia"),
  "builtin-pdf": () => import("../handlers/builtinPdf"),
  imagemagick: () => import("../handlers/imageMagick"),
  pandoc: () => import("../handlers/pandoc"),
  sqlite: () => import("../handlers/sqlite"),
  font: () => import("../handlers/font"),
  config: () => import("../handlers/config"),
  "builtin-data": () => import("../handlers/builtinData"),
  "builtin-document": () => import("../handlers/builtinDocument"),
  "office-envelope": () => import("../handlers/officeEnvelope"),
};

self.addEventListener("message", async (event: MessageEvent<ConvertRequest>) => {
  const { id, handlerId, filename, bytes, options } = event.data;
  const source: FormatSpec = {
    id: event.data.sourceId,
    label: event.data.sourceId.toUpperCase(),
    aliases: [],
    kind: "image",
    mime: event.data.sourceMime,
    lossless: false,
  };
  const target: FormatSpec = {
    id: event.data.targetId,
    label: event.data.targetId.toUpperCase(),
    aliases: [],
    kind: "image",
    mime: event.data.targetMime,
    lossless: false,
  };

  try {
    const loader = HANDLER_MAP[handlerId];
    if (!loader) throw new Error(`Unknown handler: ${handlerId}`);

    const mod = await loader();
    const handler = mod.default ?? (mod as Record<string, unknown>)[Object.keys(mod)[0]];
    if (!handler?.convert) throw new Error(`Handler ${handlerId} has no convert function`);

    const file = new File([new Uint8Array(bytes)], filename, { type: source.mime });
    const result = await handler.convert({ file, source, target, options });

    const resultBytes = await result.blob.arrayBuffer();
    const response: ConvertSuccess = {
      id,
      ok: true,
      filename: result.filename,
      mime: result.blob.type || target.mime,
      bytes: resultBytes,
      formatId: result.format.id,
    };
    self.postMessage(response, [resultBytes]);
  } catch (error) {
    const response: ConvertFailure = {
      id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
    self.postMessage(response);
  }
});
