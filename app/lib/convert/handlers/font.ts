import type {
  ConversionHandler,
  ConversionEdge,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { stripExtension } from "@/lib/convert/dataConvert";

const FONT_IDS = ["ttf", "otf", "woff", "woff2"];
const FONT_TARGETS = ["ttf", "otf", "woff", "woff2", "svg"];

const edges: ConversionEdge[] = [];
for (const from of FONT_IDS) {
  for (const to of FONT_TARGETS) {
    if (from === to) continue;
    edges.push({ from, to, cost: 1.5, handlerId: "font", lossless: true });
  }
}

async function parseFont(bytes: ArrayBuffer) {
  const opentype = await import("opentype.js");
  return opentype.parse(bytes);
}

export const fontHandler: ConversionHandler = {
  id: "font",
  label: "Font",
  edges,

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    const bytes = await input.file.arrayBuffer();
    const font = await parseFont(bytes);
    const base = stripExtension(input.file.name);
    const targetId = input.target.id;

    if (targetId === "otf") {
      const buffer = font.download();
      return {
        blob: new Blob([buffer], { type: "font/otf" }),
        filename: `${base}.otf`,
        format: lookupFormat("otf")!,
      };
    }

    if (targetId === "woff2") {
      const { woff2Encode } = await import("woff2-encoder");
      const inputBytes = new Uint8Array(bytes);
      const encoded = await woff2Encode(inputBytes);
      return {
        blob: new Blob([encoded], { type: "font/woff2" }),
        filename: `${base}.woff2`,
        format: lookupFormat("woff2")!,
      };
    }

    if (targetId === "woff") {
      const tableBuffer = font.download();
      const header = new Uint8Array([
        0x77, 0x4F, 0x46, 0x46,
        0x00, 0x01, 0x00, 0x00,
        0x00, 0x00, 0x00, 0x00,
        0x00, 0x00, 0x00, 0x00,
        0x00, 0x00, 0x00, 0x00,
        0x00, 0x00,
      ]);
      const totalSize = header.length + tableBuffer.byteLength;
      const buf = new ArrayBuffer(totalSize);
      const view = new Uint8Array(buf);
      view.set(header);
      view.set(new Uint8Array(tableBuffer), header.length);
      new DataView(buf).setUint32(4, totalSize, false);
      new DataView(buf).setUint32(16, totalSize - header.length, false);
      return {
        blob: new Blob([buf], { type: "font/woff" }),
        filename: `${base}.woff`,
        format: lookupFormat("woff")!,
      };
    }

    if (targetId === "ttf") {
      const buffer = font.download();
      return {
        blob: new Blob([buffer], { type: "font/ttf" }),
        filename: `${base}.ttf`,
        format: lookupFormat("ttf")!,
      };
    }

    if (targetId === "svg") {
      const glyphs = font.glyphs;
      let svgContent = `<svg xmlns="http://www.w3.org/2000/svg">\n`;
      for (let i = 0; i < glyphs.length; i++) {
        const glyph = glyphs.get(i);
        if (!glyph) continue;
        const path = glyph.getPath(0, 0, 1000);
        svgContent += `  <glyph id="${glyph.unicode?.[0] ? String.fromCharCode(glyph.unicode[0]) : i}" d="${path.toPathData()}" />\n`;
      }
      svgContent += `</svg>`;
      return {
        blob: new Blob([svgContent], { type: "image/svg+xml" }),
        filename: `${base}.svg`,
        format: lookupFormat("svg")!,
      };
    }

    throw new Error(`Font handler: unsupported target ${targetId}`);
  },
};

export default fontHandler;
