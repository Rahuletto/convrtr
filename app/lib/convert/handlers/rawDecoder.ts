/**
 * RAW camera image handler.
 *
 * Decoding strategy (in order):
 *   1. dcraw (Emscripten/asm.js) — 600+ camera models; pre-creates /tmp in MEMFS
 *      to work around the "No such file or directory" FS error.
 *   2. imageMagickHandler.convert() — delegates to the existing handler which
 *      already has a working initialised WASM context (avoids double-init).
 *
 * Owns all RAW → standard-image edges at cost 2.0, beating
 * imageMagick (2.5) so Dijkstra always routes RAW here first.
 */

import type {
  ConversionHandler,
  ConversionEdge,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { stripExtension } from "@/lib/convert/dataConvert";
import { imageMagickHandler } from "@/lib/convert/handlers/imageMagick";

// ── All RAW camera format IDs ──────────────────────────────────────────────
export const ALL_RAW_FORMATS = [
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
  // Olympus / OM
  "orf",
  // Panasonic
  "rw2",
  // Pentax / Ricoh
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
  // Minolta / Konica-Minolta
  "mrw",
  "mdc",
  // Hasselblad
  "3fr",
  "fff",
  // Phase One / Capture One
  "iiq",
  "cap",
  // Casio
  "bay",
  // RED Cinema
  "r3d",
  // Adobe / generic
  "dng",
  "raw",
  // Leaf / Sinar
  "mos",
];

const STANDARD_OUTPUTS = ["jpg", "png", "webp", "gif", "bmp", "tiff", "avif", "ico"];

const edges: ConversionEdge[] = [];
for (const from of ALL_RAW_FORMATS) {
  for (const to of STANDARD_OUTPUTS) {
    edges.push({
      from,
      to,
      cost: 2.0,
      handlerId: "raw-decoder",
      lossless: false,
    });
  }
}

// ── dcraw decoder ──────────────────────────────────────────────────────────
// The `dcraw` npm package is an old asm.js Emscripten build. In browser usage
// it can throw a secondary TypeError while constructing ErrnoError because
// `.stack` can be non-writable. We temporarily make Error.prototype.stack
// writable while dcraw executes so the real error path is preserved.
async function tryDcraw(file: File): Promise<Uint8Array | null> {
  try {
    const dcraw = (await import("dcraw")).default as (
      raw: Uint8Array,
      options?: Record<string, unknown>,
    ) => Uint8Array | Record<string, Uint8Array> | string;

    // Patch: make Error.prototype.stack writable so Emscripten's
    // genericErrors assignment (`err.stack = "..."`) doesn't throw.
    const stackDesc = Object.getOwnPropertyDescriptor(Error.prototype, "stack");
    if (stackDesc) {
      Object.defineProperty(Error.prototype, "stack", {
        ...stackDesc,
        writable: true,
        configurable: true,
      });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = new Uint8Array(arrayBuffer.slice());

    let tiffBytes: Uint8Array | null = null;
    try {
      const out = dcraw(buffer, { exportAsTiff: true });
      if (out instanceof Uint8Array) {
        tiffBytes = out;
      } else if (out && typeof out === "object" && !Array.isArray(out)) {
        const values = Object.values(out);
        const first = values.find((v): v is Uint8Array => v instanceof Uint8Array);
        tiffBytes = first ?? null;
      } else {
        tiffBytes = null;
      }
    } catch (inner: unknown) {
      const msg = inner instanceof Error ? inner.message : String(inner);
      const underlying = /Cannot assign to read only property 'stack' of object 'Error: (.+)'/.exec(
        msg,
      );
      throw new Error(`dcraw: ${underlying ? underlying[1] : msg}`);
    } finally {
      // Restore the original stack descriptor after dcraw execution
      if (stackDesc) {
        Object.defineProperty(Error.prototype, "stack", stackDesc);
      }
    }

    if (!tiffBytes || tiffBytes.length === 0) {
      throw new Error("dcraw returned empty output");
    }

    // Decode the TIFF, then re-encode as PNG for the next step
    const tiffBuffer = tiffBytes.buffer.slice(
      tiffBytes.byteOffset,
      tiffBytes.byteOffset + tiffBytes.byteLength,
    );
    const { decodeTiff } = await import("@/lib/convert/decoders/image");
    const { encodeImage } = await import("@/lib/convert/encoders/image");
    const ir = await decodeTiff(tiffBuffer);
    const { bytes } = await encodeImage(ir, { id: "png", mime: "image/png" } as never);
    return bytes;
  } catch (e) {
    console.warn("[raw-decoder] dcraw failed, trying ImageMagick fallback:", e);
    return null;
  }
}

// ── Handler ────────────────────────────────────────────────────────────────
export const rawDecoderHandler: ConversionHandler = {
  id: "raw-decoder",
  label: "RAW Camera Decoder",
  edges,

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    const { target, options, onProgress } = input;
    const base = stripExtension(input.file.name);
    onProgress?.(0.1);

    // 1. Try dcraw (returns PNG bytes if successful)
    const dcrawPng = await tryDcraw(input.file);
    onProgress?.(0.5);

    if (dcrawPng) {
      if (target.id === "png") {
        return {
          blob: new Blob([dcrawPng], { type: "image/png" }),
          filename: `${base}.png`,
          format: lookupFormat("png")!,
        };
      }
      // Re-encode PNG → target via builtin decoders
      const pngSpec = lookupFormat("png")!;
      const pngFile = new File([dcrawPng], `${base}.png`, { type: "image/png" });
      const { decodeImage } = await import("@/lib/convert/decoders/image");
      const { encodeImage } = await import("@/lib/convert/encoders/image");
      const ir = await decodeImage(pngFile, pngSpec);
      if (ir.kind !== "raster") throw new Error("expected raster IR from PNG decode");
      const { bytes, mime } = await encodeImage(ir, target, options);
      onProgress?.(0.95);
      return {
        blob: new Blob([bytes as unknown as ArrayBuffer], { type: mime }),
        filename: `${base}.${target.id}`,
        format: lookupFormat(target.id) ?? target,
      };
    }

    // 2. Delegate to imageMagickHandler — it already has a working WASM context
    try {
      onProgress?.(0.6);
      return await imageMagickHandler.convert(input);
    } catch (e) {
      console.warn("[raw-decoder] ImageMagick fallback also failed:", e);
    }

    throw new Error(
      `Could not decode RAW file (${input.source.label}). ` +
        `The camera model or format variant may not be supported.`,
    );
  },
};

export default rawDecoderHandler;
