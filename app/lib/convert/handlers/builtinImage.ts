
import type {
  ConversionHandler,
  ConversionEdge,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { stripExtension } from "@/lib/convert/dataConvert";
import { encodeText, encodeCsv, encodeJson } from "@/lib/convert/encoders/serializers";


const IMAGE_RASTER = ["jpg", "png", "webp", "avif", "gif", "bmp", "tiff", "ico", "jxl", "pgm", "ppm", "pbm", "pnm", "pgx"];
const IMAGE_BRIDGES = ["csv", "json", "txt", "md", "html", "pdf", "svg"];

const edges: ConversionEdge[] = [];

for (const from of IMAGE_RASTER) {
  for (const to of IMAGE_RASTER) {
    if (from === to) continue;
    edges.push({
      from,
      to,
      cost: 1.2, // JSquash decode + encode
      handlerId: "builtin-image",
      lossless: false,
    });
  }
}

for (const from of IMAGE_RASTER) {
  edges.push({
    from,
    to: "svg",
    cost: 1.5,
    handlerId: "builtin-image",
    lossless: false,
  });
}

for (const to of IMAGE_RASTER) {
  edges.push({
    from: "svg",
    to,
    cost: 2.0, // resvg WASM
    handlerId: "builtin-image",
    lossless: false,
  });
}

for (const from of [...IMAGE_RASTER, "svg"]) {
  for (const to of IMAGE_BRIDGES) {
    edges.push({
      from,
      to,
      cost: 2.0,
      handlerId: "builtin-image",
      lossless: false,
    });
  }
}

const RAW_FORMATS = [
  "nef", "orf", "raf", "arw", "cr2", "cr3", "dng", "raw",
  "k25", "kdc", "dcr", "mef", "mos", "mrw", "pef", "sr2",
  "srf", "srw", "x3f", "erf", "rw2", "rwl",
];
for (const raw of RAW_FORMATS) {
  for (const to of IMAGE_RASTER) {
    edges.push({
      from: raw,
      to,
      cost: 3.0, // High cost: dcraw + encode
      handlerId: "builtin-image",
      lossless: false,
    });
  }
}

const EXTRA_IMAGE = ["heic", "tga", "pcx", "psd"];
for (const from of EXTRA_IMAGE) {
  for (const to of IMAGE_RASTER) {
    edges.push({
      from,
      to,
      cost: 2.5,
      handlerId: "builtin-image",
      lossless: false,
    });
  }
}


export const builtinImageHandler: ConversionHandler = {
  id: "builtin-image",
  label: "Built-in Image",
  edges,

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    const { source, target, options, onProgress } = input;
    const base = stripExtension(input.file.name);

    onProgress?.(0.1);

    const { decodeImage, rasterizeVector } = await import(
      "@/lib/convert/decoders/image"
    );
    const { encodeImage } = await import("@/lib/convert/encoders/image");

    onProgress?.(0.2);

    const decoded = await decodeImage(input.file, source);
    const raster =
      decoded.kind === "raster" ? decoded : await rasterizeVector(decoded);

    onProgress?.(0.5);

    if (target.kind === "image" || target.id === "svg") {
      if (target.id === "svg") {
        const { rasterToSvg } = await import(
          "@/lib/convert/bridges/imageBridges"
        );
        const png = await encodeImage(raster, {
          ...target,
          id: "png",
        } as never);
        const svg = rasterToSvg(raster, png.bytes);
        return {
          blob: new Blob([encodeText(svg)], { type: target.mime }),
          filename: `${base}.svg`,
          format: lookupFormat("svg")!,
        };
      }

      const { bytes, mime } = await encodeImage(raster, target, options);
      onProgress?.(0.95);
      return {
        blob: new Blob([bytes as unknown as ArrayBuffer], { type: mime }),
        filename: `${base}.${target.id}`,
        format: lookupFormat(target.id) ?? target,
      };
    }

    const {
      rasterToCsvRows,
      rasterToJson,
      rasterToAsciiText,
      rasterToHtml,
    } = await import("@/lib/convert/bridges/imageBridges");

    if (target.id === "csv") {
      const table = rasterToCsvRows(raster);
      return {
        blob: new Blob([encodeCsv(table)], { type: target.mime }),
        filename: `${base}.csv`,
        format: lookupFormat("csv")!,
      };
    }

    if (target.id === "json") {
      const data = rasterToJson(raster);
      return {
        blob: new Blob([encodeJson(data)], { type: target.mime }),
        filename: `${base}.json`,
        format: lookupFormat("json")!,
      };
    }

    if (target.id === "txt") {
      const text = rasterToAsciiText(raster);
      return {
        blob: new Blob([encodeText(text)], { type: target.mime }),
        filename: `${base}.txt`,
        format: lookupFormat("txt")!,
      };
    }

    if (target.id === "md") {
      const ascii = rasterToAsciiText(raster);
      const md = `# ${base}\n\nOriginal: ${raster.width}x${raster.height} px\n\n\`\`\`\n${ascii.content}\n\`\`\`\n`;
      return {
        blob: new Blob([encodeText({ kind: "text", content: md })], {
          type: target.mime,
        }),
        filename: `${base}.md`,
        format: lookupFormat("md")!,
      };
    }

    if (target.id === "html") {
      const { bytes: png } = await encodeImage(raster, {
        ...target,
        id: "png",
      } as never);
      const html = rasterToHtml(raster, png, input.file.name);
      return {
        blob: new Blob([encodeText(html)], { type: target.mime }),
        filename: `${base}.html`,
        format: lookupFormat("html")!,
      };
    }

    if (target.id === "pdf") {
      const { convertImageToPdf } = await import(
        "@/lib/convert/bridges/pdfBridges"
      );
      let bytes: Uint8Array;
      let type: "jpg" | "png";

      if (
        raster.kind === "raster" &&
        (source.id === "jpg" || source.id === "jpeg")
      ) {
        bytes = new Uint8Array(await input.file.arrayBuffer());
        type = "jpg";
      } else if (raster.kind === "raster" && source.id === "png") {
        bytes = new Uint8Array(await input.file.arrayBuffer());
        type = "png";
      } else {
        const pngRes = await encodeImage(
          raster,
          { id: "png", mime: "image/png" } as never,
          options,
        );
        bytes = pngRes.bytes;
        type = "png";
      }

      const pdfBytes = await convertImageToPdf(bytes, type);
      return {
        blob: new Blob([pdfBytes], { type: target.mime }),
        filename: `${base}.pdf`,
        format: lookupFormat("pdf")!,
      };
    }

    throw new Error(
      `builtin-image: unsupported target ${target.id}`,
    );
  },
};

export default builtinImageHandler;
