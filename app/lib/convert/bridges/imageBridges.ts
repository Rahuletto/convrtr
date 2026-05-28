/**
 * Cross-domain bridges that turn a raster image into another matter.
 */

import type { RasterIR, TabularIR, DataIR, TextIR } from "@/lib/convert/ir";

export function rasterToCsvRows(raster: RasterIR): TabularIR {
  const { width, height, data } = raster;
  const rows: string[][] = Array.from({ length: height }, (_, y) => {
    return Array.from({ length: width }, (_, x) => {
      const i = y * width * 4 + x * 4;
      return `${data[i]},${data[i + 1]},${data[i + 2]},${data[i + 3]}`;
    });
  });
  return { kind: "tabular", rows };
}

export function rasterToCsvHexRows(raster: RasterIR): TabularIR {
  const { width, height, data } = raster;
  const rows: string[][] = Array.from({ length: height }, (_, y) => {
    return Array.from({ length: width }, (_, x) => {
      const i = y * width * 4 + x * 4;
      const hex = (n: number) => n.toString(16).padStart(2, "0");
      return `#${hex(data[i])}${hex(data[i + 1])}${hex(data[i + 2])}${hex(data[i + 3])}`;
    });
  });
  return { kind: "tabular", rows };
}

export function rasterToJson(raster: RasterIR): DataIR {
  const { width, height, data } = raster;
  const pixels: Array<Array<{ r: number; g: number; b: number; a: number }>> = Array.from(
    { length: height },
    (_, y) =>
      Array.from({ length: width }, (_, x) => {
        const i = y * width * 4 + x * 4;
        return {
          r: data[i],
          g: data[i + 1],
          b: data[i + 2],
          a: data[i + 3],
        };
      }),
  );
  return {
    kind: "data",
    value: { width, height, channels: 4, colorSpace: "srgb", pixels },
  };
}

export function rasterToAsciiText(raster: RasterIR, width = 120): TextIR {
  const ramp = " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
  const stepX = Math.max(1, Math.floor(raster.width / width));
  const stepY = stepX * 2;
  const cols = Math.floor(raster.width / stepX);
  const rows = Math.floor(raster.height / stepY);
  const out: string[] = Array.from({ length: rows }, () => "");

  for (let ry = 0; ry < rows; ry++) {
    const line: string[] = Array.from({ length: cols }, () => "");
    for (let rx = 0; rx < cols; rx++) {
      const sx = rx * stepX;
      const sy = ry * stepY;
      let r = 0,
        g = 0,
        b = 0,
        count = 0;
      for (let dy = 0; dy < stepY && sy + dy < raster.height; dy++) {
        const off = (sy + dy) * raster.width * 4;
        for (let dx = 0; dx < stepX && sx + dx < raster.width; dx++) {
          const i = off + (sx + dx) * 4;
          r += raster.data[i];
          g += raster.data[i + 1];
          b += raster.data[i + 2];
          count++;
        }
      }
      const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / Math.max(1, count) / 255;
      const idx = Math.min(ramp.length - 1, Math.floor(luma * (ramp.length - 1)));
      line[rx] = ramp[idx];
    }
    out[ry] = line.join("");
  }
  return { kind: "text", content: out.join("\n") };
}

export function rasterToHtml(raster: RasterIR, pngBytes: Uint8Array, originalName: string): TextIR {
  let bin = "";
  for (let i = 0; i < pngBytes.length; i++) bin += String.fromCharCode(pngBytes[i]);
  const b64 = typeof btoa !== "undefined" ? btoa(bin) : "";
  const safeName = originalName.replace(/[<>&"]/g, "");
  const html =
    `<!doctype html>\n<html lang="en">\n<head>\n` +
    `<meta charset="utf-8">\n` +
    `<title>${safeName}</title>\n` +
    `<style>body{margin:0;background:#111;display:grid;place-items:center;min-height:100vh}img{max-width:100%;height:auto}</style>\n` +
    `</head>\n<body>\n` +
    `<img alt="${safeName}" width="${raster.width}" height="${raster.height}" src="data:image/png;base64,${b64}">\n` +
    `</body>\n</html>\n`;
  return { kind: "text", content: html };
}

export function rasterToSvg(raster: RasterIR, pngBytes: Uint8Array): TextIR {
  let bin = "";
  for (let i = 0; i < pngBytes.length; i++) bin += String.fromCharCode(pngBytes[i]);
  const b64 = typeof btoa !== "undefined" ? btoa(bin) : "";
  const svg =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" width="${raster.width}" height="${raster.height}" viewBox="0 0 ${raster.width} ${raster.height}">\n` +
    `  <image width="${raster.width}" height="${raster.height}" xlink:href="data:image/png;base64,${b64}" xmlns:xlink="http://www.w3.org/1999/xlink"/>\n` +
    `</svg>\n`;
  return { kind: "text", content: svg };
}
