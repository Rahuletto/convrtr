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
        0x77, 0x4f, 0x46, 0x46, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
        0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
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
      // Create a specimen preview of the font using opentype.js paths
      const fontName = font.names.fontFamily?.en || font.names.postScriptName?.en || base;
      
      let paths = "";
      
      // Draw Title
      try {
        const titlePath = font.getPath(fontName, 40, 335, 36);
        paths += `  <path d="${titlePath.toPathData()}" fill="#1e293b" />\n`;
      } catch {}

      // Draw Separator Line
      paths += `  <line x1="40" y1="310" x2="760" y2="310" stroke="#cbd5e1" stroke-width="2" />\n`;

      // Draw Uppercase
      try {
        const upperPath = font.getPath("A B C D E F G H I J K L M N O P Q R S T U V W X Y Z", 40, 260, 24);
        paths += `  <path d="${upperPath.toPathData()}" fill="#334155" />\n`;
      } catch {}

      // Draw Lowercase
      try {
        const lowerPath = font.getPath("a b c d e f g h i j k l m n o p q r s t u v w x y z", 40, 210, 24);
        paths += `  <path d="${lowerPath.toPathData()}" fill="#334155" />\n`;
      } catch {}

      // Draw Numbers & Punctuation
      try {
        const numPath = font.getPath("0 1 2 3 4 5 6 7 8 9  ! @ # $ % ^ & * ( ) _ + - =", 40, 160, 24);
        paths += `  <path d="${numPath.toPathData()}" fill="#334155" />\n`;
      } catch {}

      // Draw Specimen Text
      try {
        const sentencePath = font.getPath("The quick brown fox jumps over the lazy dog.", 40, 90, 20);
        paths += `  <path d="${sentencePath.toPathData()}" fill="#475569" />\n`;
      } catch {}

      const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400" width="800" height="400" style="background:#ffffff;">\n  <g transform="scale(1, -1) translate(0, -400)">\n  ${paths}  </g>\n</svg>`;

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
