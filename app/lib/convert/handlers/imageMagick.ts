import type {
  ConversionHandler,
  ConversionEdge,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { stripExtension } from "@/lib/convert/dataConvert";

const EXOTIC_SOURCES = ["psd", "exr", "dds", "tga", "pcx", "xbm", "xpm", "heic", "icns", "tga"];
const STANDARD_IMAGES = ["png", "jpg", "webp", "bmp", "tiff", "ico"];

const edges: ConversionEdge[] = [];

for (const from of EXOTIC_SOURCES) {
  for (const to of STANDARD_IMAGES) {
    edges.push({ from, to, cost: 2.5, handlerId: "imagemagick", lossless: false });
  }
}

for (const from of ["png", "jpg", "webp", "gif", "bmp", "tiff", "ico"]) {
  for (const to of STANDARD_IMAGES) {
    if (from === to) continue;
    edges.push({ from, to, cost: 2.0, handlerId: "imagemagick", lossless: false });
  }
}

let magickReady: Promise<void> | null = null;

async function ensureMagick() {
  if (magickReady) return magickReady;
  magickReady = (async () => {
    const { initialize } = await import("@imagemagick/magick-wasm");
    const wasmUrl = "/assets/magick/magick.wasm";
    const resp = await fetch(wasmUrl);
    const buf = await resp.arrayBuffer();
    await initialize(new Uint8Array(buf));
  })();
  return magickReady;
}

const EXT_MAP: Record<string, string> = {
  jpg: "jpg",
  jpeg: "jpg",
  png: "png",
  webp: "webp",
  gif: "gif",
  bmp: "bmp",
  tiff: "tiff",
  tif: "tiff",
  ico: "ico",
  psd: "psd",
  exr: "exr",
  tga: "tga",
  pcx: "pcx",
  xbm: "xbm",
  xpm: "xpm",
  heic: "heic",
  icns: "icns",
};

export const imageMagickHandler: ConversionHandler = {
  id: "imagemagick",
  label: "ImageMagick",
  edges,

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    const { ImageMagick } = await import("@imagemagick/magick-wasm");
    await ensureMagick();

    const bytes = new Uint8Array(await input.file.arrayBuffer());
    const outputId = input.target.id === "yml" ? "yaml" : input.target.id;

    const result = await ImageMagick.read(bytes, (img) => {
      const outExt = EXT_MAP[outputId] ?? outputId;
      img.write(outExt, (data) => data);
    });

    const base = stripExtension(input.file.name);
    return {
      blob: new Blob([result], { type: input.target.mime }),
      filename: `${base}.${input.target.id}`,
      format: lookupFormat(input.target.id) ?? input.target,
    };
  },
};

export default imageMagickHandler;
