import type {
  ConversionHandler,
  ConversionEdge,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { stripExtension } from "@/lib/convert/dataConvert";

const RAW_FORMATS = [
  // Nikon
  "nef",
  "nrw",
  // Canon
  "cr2",
  "crw",
  "cr3",
  // Sony
  "arw",
  "srf",
  "sr2",
  // Fujifilm
  "raf",
  // Olympus
  "orf",
  // Panasonic
  "rw2",
  // Pentax
  "pef",
  "ptx",
  // Samsung
  "srw",
  // Leica
  "rwl",
  // Sigma
  "x3f",
  // Epson
  "erf",
  // Kodak
  "dcr",
  "kdc",
  "k25",
  "dcs",
  "drf",
  // Mamiya
  "mef",
  // Minolta
  "mrw",
  "mdc",
  // Hasselblad
  "3fr",
  "fff",
  // Phase One
  "iiq",
  "cap",
  // Casio
  "bay",
  // RED Cinema
  "r3d",
  // Adobe / generic
  "dng",
  "raw",
  // Leaf
  "mos",
];

const EXOTIC_SOURCES = [
  "psd",
  "exr",
  "dds",
  "tga",
  "pcx",
  "xbm",
  "xpm",
  "heic",
  "icns",
  ...RAW_FORMATS,
];
const STANDARD_DECODE_IMAGES = ["png", "jpg", "webp", "bmp", "tiff", "gif"];
const STANDARD_ENCODE_IMAGES = ["png", "jpg", "webp", "bmp", "gif", "ico"];

const edges: ConversionEdge[] = [];

for (const from of EXOTIC_SOURCES) {
  for (const to of STANDARD_ENCODE_IMAGES) {
    edges.push({ from, to, cost: 2.5, handlerId: "imagemagick", lossless: false });
  }
}

for (const from of STANDARD_DECODE_IMAGES) {
  for (const to of STANDARD_ENCODE_IMAGES) {
    if (from === to) continue;
    edges.push({ from, to, cost: 2.0, handlerId: "imagemagick", lossless: false });
  }
}

let magickReady: Promise<void> | null = null;

async function ensureMagick() {
  if (magickReady) return magickReady;
  magickReady = (async () => {
    const { initializeImageMagick } = await import("@imagemagick/magick-wasm");
    const wasmUrl = "/assets/magick/magick.wasm";
    const resp = await fetch(wasmUrl);
    if (!resp.ok) {
      throw new Error(`failed to load ImageMagick wasm: ${resp.status} ${resp.statusText}`);
    }
    const buf = await resp.arrayBuffer();
    await initializeImageMagick(new Uint8Array(buf));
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
  // RAW camera formats — ImageMagick reads these natively
  nef: "nef",
  orf: "orf",
  raf: "raf",
  arw: "arw",
  cr2: "cr2",
  crw: "crw",
  dng: "dng",
  raw: "raw",
  k25: "k25",
  kdc: "kdc",
  dcr: "dcr",
  mef: "mef",
  mos: "mos",
  mrw: "mrw",
  pef: "pef",
  sr2: "sr2",
  srf: "srf",
  srw: "srw",
  x3f: "x3f",
  erf: "erf",
  rw2: "rw2",
  rwl: "rwl",
};

export const imageMagickHandler: ConversionHandler = {
  id: "imagemagick",
  label: "ImageMagick",
  edges,

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    const { ImageMagick, MagickReadSettings } = await import("@imagemagick/magick-wasm");
    await ensureMagick();

    const bytes = new Uint8Array(await input.file.arrayBuffer());
    const outputId = input.target.id === "yml" ? "yaml" : input.target.id;
    const outExt = EXT_MAP[outputId] ?? outputId;
    const isRawInput = RAW_FORMATS.includes(input.source.id);

    const result = isRawInput
      ? await ImageMagick.readCollection(
          bytes,
          (() => {
            const settings = new MagickReadSettings();
            // Force the RAW coder path and disable common auto-preview shortcuts.
            settings.format = input.source.id.toUpperCase();
            settings.setDefine("dng:use-camera-wb", "true");
            settings.setDefine("dng:use-auto-wb", "false");
            settings.setDefine("dng:no-auto-bright", "true");
            settings.setDefine("dng:output-color", "1");
            settings.setDefine("dng:interpolation-quality", "12");
            return settings;
          })(),
          (images) => {
            if (images.length === 0) {
              throw new Error(`ImageMagick returned no frames for RAW input: ${input.source.id}`);
            }

            let best = images[0];
            let bestArea = best.width * best.height;
            for (const image of images) {
              const area = image.width * image.height;
              if (area > bestArea) {
                best = image;
                bestArea = area;
              }
            }

            const dims = images.map((image) => `${image.width}x${image.height}`).join(", ");
            console.info(`[imagemagick] RAW frames: ${input.source.id} -> ${dims}`);
            console.info(
              `[imagemagick] RAW frame selection: ${input.source.id} -> ${best.width}x${best.height}`,
            );
            return best.write(outExt, (data) => data);
          },
        )
      : await ImageMagick.read(bytes, (img) => img.write(outExt, (data) => data));

    const base = stripExtension(input.file.name);
    return {
      blob: new Blob([result], { type: input.target.mime }),
      filename: `${base}.${input.target.id}`,
      format: lookupFormat(input.target.id) ?? input.target,
    };
  },
};

export default imageMagickHandler;
