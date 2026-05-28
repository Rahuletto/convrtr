/**
 * Smoke test for the convert engine's pure-data parts (no DOM required):
 *   - format lookup (case, alias, mime)
 *   - capabilities (image source → image + bridge targets)
 *   - bridges: raster → CSV / JSON / ASCII
 *   - serializers: CSV / TEXT / JSON
 *
 * Run with: bun run scripts/smoke-convert.ts
 */

import { lookupFormat, formatFromFilename } from "../app/lib/convert/formats";
import { targetsFor } from "../app/lib/convert/capabilities";
import {
  rasterToCsvRows,
  rasterToCsvHexRows,
  rasterToJson,
  rasterToAsciiText,
} from "../app/lib/convert/bridges/imageBridges";
import {
  encodeCsv,
  encodeJson,
  encodeText,
} from "../app/lib/convert/encoders/serializers";
import type { RasterIR } from "../app/lib/convert/ir";

let failed = 0;
function check(label: string, cond: boolean, detail?: string) {
  if (cond) {
    console.log(`✓ ${label}`);
  } else {
    failed++;
    console.error(`✗ ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

// 1. Format lookup
check("lookupFormat('PNG') resolves", lookupFormat("PNG")?.id === "png");
check("lookupFormat('jpeg') aliases to jpg", lookupFormat("jpeg")?.id === "jpg");
check("lookupFormat('.csv') strips dot", lookupFormat(".csv")?.id === "csv");
check("formatFromFilename('a.WEBP')", formatFromFilename("a.WEBP")?.id === "webp");
check("lookupFormat('json') is data kind", lookupFormat("json")?.kind === "data");

// 2. Capabilities for image source include bridges
const png = lookupFormat("png")!;
const ids = targetsFor(png).map((f) => f.id).sort();
const expected = ["avif","bmp","csv","gif","html","ico","jpg","json","jxl","md","pbm","pdf","pgm","pgx","pnm","ppm","svg","tiff","txt","webp"];
check(
  "image source excludes self + includes bridges",
  JSON.stringify(ids) === JSON.stringify(expected),
  `got ${JSON.stringify(ids)}`,
);

const pdf = lookupFormat("pdf")!;
const pdfIds = targetsFor(pdf).map((f) => f.id).sort();
const pdfExpected = ["avif","bmp","csv","docx","epub","gif","html","ico","ini","jpg","json","json5","jsonc","jxl","md","odt","pbm","pgm","pgx","png","pnm","ppm","pptx","rtf","svg","tiff","toml","txt","webp","xlsx","xml","yaml","yaml"];
check(
  "pdf source → image renders + text extracts",
  JSON.stringify(pdfIds) === JSON.stringify(pdfExpected),
  `got ${JSON.stringify(pdfIds)}`,
);

// 3. Audio capabilities
const mp3 = lookupFormat("mp3")!;
check("audio source has targets", targetsFor(mp3).length > 0);

// 3. Build a tiny 2×2 RGBA raster: red, green, blue, transparent
const raster: RasterIR = {
  kind: "raster",
  width: 2,
  height: 2,
  data: new Uint8ClampedArray([
    255, 0, 0, 255,
    0, 255, 0, 255,
    0, 0, 255, 255,
    0, 0, 0, 0,
  ]),
};

// 4. CSV rows shape
const csv = rasterToCsvRows(raster);
check("csv has 2 rows", csv.rows.length === 2);
check("csv row 0 col 0 is red rgba", csv.rows[0][0] === "255,0,0,255");
check("csv row 1 col 1 is transparent", csv.rows[1][1] === "0,0,0,0");

// 5. CSV hex variant
const hex = rasterToCsvHexRows(raster);
check("csv hex red", hex.rows[0][0] === "#ff0000ff");
check("csv hex transparent", hex.rows[1][1] === "#00000000");

// 6. JSON shape
const j = rasterToJson(raster);
const v = j.value as { width: number; height: number; pixels: Array<Array<{ r: number }>> };
check("json width", v.width === 2);
check("json pixel[0][0].r=255", v.pixels[0][0].r === 255);

// 7. ASCII bridge runs without error and produces text
const ascii = rasterToAsciiText(raster, 8);
check("ascii produced text", ascii.content.length > 0);

// 8. Serializers produce bytes
const csvBytes = encodeCsv(csv);
const csvStr = new TextDecoder().decode(csvBytes);
check("csv encoded with CRLF", csvStr.includes("\r\n"));
check("csv encoded contains red row", csvStr.includes("255,0,0,255"));

const jsonBytes = encodeJson(j);
const jsonStr = new TextDecoder().decode(jsonBytes);
check("json roundtrips", JSON.parse(jsonStr).width === 2);

const txtBytes = encodeText(ascii);
check("text encoded non-empty", txtBytes.byteLength > 0);

// 9. CSV-quoting safety
const tricky = encodeCsv({
  kind: "tabular",
  rows: [['a, b', 'c"d', "line\nbreak"]],
});
const trickyStr = new TextDecoder().decode(tricky);
check("csv quotes commas", trickyStr.includes('"a, b"'));
check("csv escapes quotes", trickyStr.includes('"c""d"'));
check("csv quotes newlines", trickyStr.includes('"line\nbreak"'));

if (failed) {
  console.error(`\n${failed} check(s) failed`);
  process.exit(1);
} else {
  console.log("\nAll engine checks passed ✓");
}
