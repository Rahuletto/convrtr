/**
 * PDF-side bridges: stitching multi-page raster output into a single image,
 * shaping extracted text into MD/HTML.
 */

import type { RasterIR, TextIR } from "@/lib/convert/ir";

export function stitchPagesVertical(pages: RasterIR[], gutter = 16): RasterIR {
  if (pages.length === 0) {
    throw new Error("stitchPagesVertical: no pages");
  }
  if (pages.length === 1) return pages[0];

  const width = Math.max(...pages.map((p) => p.width));
  const height = pages.reduce((sum, p) => sum + p.height, 0) + gutter * (pages.length - 1);

  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < out.length; i += 4) {
    out[i] = 255;
    out[i + 1] = 255;
    out[i + 2] = 255;
    out[i + 3] = 255;
  }

  let y = 0;
  for (let pi = 0; pi < pages.length; pi++) {
    const page = pages[pi];
    const xOff = Math.floor((width - page.width) / 2);
    for (let row = 0; row < page.height; row++) {
      const srcOff = row * page.width * 4;
      const dstOff = ((y + row) * width + xOff) * 4;
      out.set(page.data.subarray(srcOff, srcOff + page.width * 4), dstOff);
    }
    y += page.height + (pi < pages.length - 1 ? gutter : 0);
  }

  return { kind: "raster", width, height, data: out };
}

export function pdfTextToMarkdown(text: TextIR, baseName: string): TextIR {
  const pages = text.content.split(/\n\n\f\n\n/);
  const lines: string[] = [`# ${baseName}\n`];
  pages.forEach((p, i) => {
    lines.push(`## Page ${i + 1}\n`);
    lines.push(p.trim());
    lines.push("");
  });
  return { kind: "text", content: lines.join("\n") };
}

export function pdfTextToHtml(text: TextIR, title: string): TextIR {
  const pages = text.content.split(/\n\n\f\n\n/);
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const safeTitle = esc(title);
  const body = pages
    .map(
      (p, i) =>
        `<section class="page" data-page="${i + 1}">\n` +
        `  <h2>Page ${i + 1}</h2>\n` +
        `  <pre>${esc(p.trim())}</pre>\n` +
        `</section>`,
    )
    .join("\n");
  const html =
    `<!doctype html>\n<html lang="en">\n<head>\n` +
    `<meta charset="utf-8">\n<title>${safeTitle}</title>\n` +
    `<style>body{font:16px/1.5 system-ui,sans-serif;max-width:900px;margin:2rem auto;padding:0 1rem}` +
    `pre{white-space:pre-wrap;word-wrap:break-word;font:inherit}` +
    `.page+.page{border-top:1px solid #ddd;margin-top:2rem;padding-top:2rem}</style>\n` +
    `</head>\n<body>\n<h1>${safeTitle}</h1>\n${body}\n</body>\n</html>\n`;
  return { kind: "text", content: html };
}

export async function convertImageToPdf(
  imageBytes: Uint8Array,
  imageType: "jpg" | "png",
  logicalWidth?: number,
  logicalHeight?: number,
): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const pdfDoc = await PDFDocument.create();

  let img;
  if (imageType === "jpg") {
    img = await pdfDoc.embedJpg(imageBytes);
  } else {
    img = await pdfDoc.embedPng(imageBytes);
  }

  const w = logicalWidth ?? img.width;
  const h = logicalHeight ?? img.height;
  const page = pdfDoc.addPage([w, h]);
  page.drawImage(img, {
    x: 0,
    y: 0,
    width: w,
    height: h,
  });

  return await pdfDoc.save();
}

function parseTransform(transformStr: string): [number, number, number, number, number, number] {
  let a = 1, b = 0, c = 0, d = 1, e = 0, f = 0;
  const regex = /([a-zA-Z]+)\s*\(([^)]+)\)/g;
  let match;
  while ((match = regex.exec(transformStr)) !== null) {
    const type = match[1].toLowerCase();
    const args = match[2].split(/[\s,]+/).map(parseFloat);
    let ta = 1, tb = 0, tc = 0, td = 1, te = 0, tf = 0;
    if (type === "translate") {
      te = args[0] || 0;
      tf = args[1] || 0;
    } else if (type === "scale") {
      ta = args[0] !== undefined ? args[0] : 1;
      td = args[1] !== undefined ? args[1] : ta;
    } else if (type === "rotate") {
      const angle = (args[0] || 0) * Math.PI / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      ta = cos;
      tb = sin;
      tc = -sin;
      td = cos;
      if (args.length >= 3) {
        const cx = args[1];
        const cy = args[2];
        te = cx - cx * cos + cy * sin;
        tf = cy - cx * sin - cy * cos;
      }
    } else if (type === "matrix") {
      ta = args[0] !== undefined ? args[0] : 1;
      tb = args[1] !== undefined ? args[1] : 0;
      tc = args[2] !== undefined ? args[2] : 0;
      td = args[3] !== undefined ? args[3] : 1;
      te = args[4] !== undefined ? args[4] : 0;
      tf = args[5] !== undefined ? args[5] : 0;
    }
    const next_a = a * ta + c * tb;
    const next_b = b * ta + d * tb;
    const next_c = a * tc + c * td;
    const next_d = b * tc + d * td;
    const next_e = a * te + c * tf + e;
    const next_f = b * te + d * tf + f;
    a = next_a;
    b = next_b;
    c = next_c;
    d = next_d;
    e = next_e;
    f = next_f;
  }
  return [a, b, c, d, e, f];
}

function getCumulativeMatrix(element: Element): [number, number, number, number, number, number] {
  let a = 1, b = 0, c = 0, d = 1, e = 0, f = 0;
  let current: Element | null = element;
  while (current && current.tagName !== "svg") {
    const transformStr = current.getAttribute("transform");
    if (transformStr) {
      const [pa, pb, pc, pd, pe, pf] = parseTransform(transformStr);
      const next_a = pa * a + pc * b;
      const next_b = pb * a + pd * b;
      const next_c = pa * c + pc * d;
      const next_d = pb * c + pd * d;
      const next_e = pa * e + pc * f + pe;
      const next_f = pb * e + pd * f + pf;
      a = next_a;
      b = next_b;
      c = next_c;
      d = next_d;
      e = next_e;
      f = next_f;
    }
    current = current.parentElement;
  }
  return [a, b, c, d, e, f];
}

function transformPathData(d: string, matrix: [number, number, number, number, number, number]): string {
  const [a, b, c, dVal, e, f] = matrix;
  if (a === 1 && b === 0 && c === 0 && dVal === 1 && e === 0 && f === 0) {
    return d;
  }
  const tokens = d.match(/[a-df-zA-DF-Z]+|-?\d*\.?\d+(?:[eE][-+]?\d+)?/g) || [];
  const result: string[] = [];
  let i = 0;
  let currentCmd = "";
  while (i < tokens.length) {
    const token = tokens[i];
    if (/[a-zA-Z]/.test(token)) {
      currentCmd = token;
      result.push(token);
      i++;
    } else {
      const cmdLower = currentCmd.toLowerCase();
      if (cmdLower === "m" || cmdLower === "l" || cmdLower === "t") {
        if (i + 1 < tokens.length) {
          const x = parseFloat(tokens[i]);
          const y = parseFloat(tokens[i + 1]);
          const nx = a * x + c * y + e;
          const ny = b * x + dVal * y + f;
          result.push(nx.toFixed(3), ny.toFixed(3));
          i += 2;
        } else {
          result.push(tokens[i]);
          i++;
        }
      } else if (cmdLower === "h") {
        const x = parseFloat(tokens[i]);
        if (b === 0 && c === 0) {
          const nx = a * x + e;
          result.push(nx.toFixed(3));
          i++;
        } else {
          const nx = a * x + e;
          result.push(nx.toFixed(3));
          i++;
        }
      } else if (cmdLower === "v") {
        const y = parseFloat(tokens[i]);
        const ny = dVal * y + f;
        result.push(ny.toFixed(3));
        i++;
      } else if (cmdLower === "c") {
        if (i + 5 < tokens.length) {
          const x1 = parseFloat(tokens[i]);
          const y1 = parseFloat(tokens[i + 1]);
          const x2 = parseFloat(tokens[i + 2]);
          const y2 = parseFloat(tokens[i + 3]);
          const x = parseFloat(tokens[i + 4]);
          const y = parseFloat(tokens[i + 5]);
          const nx1 = a * x1 + c * y1 + e;
          const ny1 = b * x1 + dVal * y1 + f;
          const nx2 = a * x2 + c * y2 + e;
          const ny2 = b * x2 + dVal * y2 + f;
          const nx = a * x + c * y + e;
          const ny = b * x + dVal * y + f;
          result.push(
            nx1.toFixed(3), ny1.toFixed(3),
            nx2.toFixed(3), ny2.toFixed(3),
            nx.toFixed(3), ny.toFixed(3)
          );
          i += 6;
        } else {
          result.push(tokens[i]);
          i++;
        }
      } else if (cmdLower === "q" || cmdLower === "s") {
        if (i + 3 < tokens.length) {
          const x1 = parseFloat(tokens[i]);
          const y1 = parseFloat(tokens[i + 1]);
          const x = parseFloat(tokens[i + 2]);
          const y = parseFloat(tokens[i + 3]);
          const nx1 = a * x1 + c * y1 + e;
          const ny1 = b * x1 + dVal * y1 + f;
          const nx = a * x + c * y + e;
          const ny = b * x + dVal * y + f;
          result.push(
            nx1.toFixed(3), ny1.toFixed(3),
            nx.toFixed(3), ny.toFixed(3)
          );
          i += 4;
        } else {
          result.push(tokens[i]);
          i++;
        }
      } else if (cmdLower === "a") {
        if (i + 6 < tokens.length) {
          const rx = parseFloat(tokens[i]);
          const ry = parseFloat(tokens[i + 1]);
          const rot = parseFloat(tokens[i + 2]);
          const largeArc = tokens[i + 3];
          const sweep = tokens[i + 4];
          const x = parseFloat(tokens[i + 5]);
          const y = parseFloat(tokens[i + 6]);
          const scaleX = Math.sqrt(a * a + b * b);
          const scaleY = Math.sqrt(c * c + dVal * dVal);
          const nrx = rx * scaleX;
          const nry = ry * scaleY;
          const nx = a * x + c * y + e;
          const ny = b * x + dVal * y + f;
          const det = a * dVal - b * c;
          const nSweep = det < 0 ? (sweep === "0" ? "1" : "0") : sweep;
          result.push(
            nrx.toFixed(3), nry.toFixed(3),
            rot.toString(),
            largeArc,
            nSweep,
            nx.toFixed(3), ny.toFixed(3)
          );
          i += 7;
        } else {
          result.push(tokens[i]);
          i++;
        }
      } else {
        result.push(tokens[i]);
        i++;
      }
    }
  }
  return result.join(" ");
}

export async function convertSvgToPdfVector(svgText: string): Promise<Uint8Array> {
  const { PDFDocument, rgb } = await import("pdf-lib");
  const pdfDoc = await PDFDocument.create();

  const widthMatch = svgText.match(/width=["'](\d+)(?:px)?["']/i);
  const heightMatch = svgText.match(/height=["'](\d+)(?:px)?["']/i);
  const viewBoxMatch = svgText.match(/viewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.-]+)\s+([\d.-]+)/i);

  let width = 800;
  let height = 400;
  if (widthMatch) width = parseInt(widthMatch[1], 10);
  if (heightMatch) height = parseInt(heightMatch[1], 10);
  if ((!widthMatch || !heightMatch) && viewBoxMatch) {
    width = Math.round(parseFloat(viewBoxMatch[1]));
    height = Math.round(parseFloat(viewBoxMatch[2]));
  }

  const page = pdfDoc.addPage([width, height]);

  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, "image/svg+xml");

  const paths = Array.from(doc.querySelectorAll("path"));
  for (const path of paths) {
    const d = path.getAttribute("d");
    if (!d) continue;

    const fill = path.getAttribute("fill") || "#000000";
    let color = rgb(0, 0, 0);
    if (fill.startsWith("#")) {
      const hex = fill.slice(1);
      const r = parseInt(hex.substring(0, 2), 16) / 255;
      const g = parseInt(hex.substring(2, 4), 16) / 255;
      const b = parseInt(hex.substring(4, 6), 16) / 255;
      color = rgb(r, g, b);
    }

    const matrix = getCumulativeMatrix(path);
    const transformedD = transformPathData(d, matrix);

    page.drawSvgPath(transformedD, {
      x: 0,
      y: height,
      color,
    });
  }

  const lines = Array.from(doc.querySelectorAll("line"));
  for (const line of lines) {
    const x1 = parseFloat(line.getAttribute("x1") || "0");
    const y1 = parseFloat(line.getAttribute("y1") || "0");
    const x2 = parseFloat(line.getAttribute("x2") || "0");
    const y2 = parseFloat(line.getAttribute("y2") || "0");
    const stroke = line.getAttribute("stroke") || "#000000";
    const strokeWidth = parseFloat(line.getAttribute("stroke-width") || "1");

    let color = rgb(0, 0, 0);
    if (stroke.startsWith("#")) {
      const hex = stroke.slice(1);
      const r = parseInt(hex.substring(0, 2), 16) / 255;
      const g = parseInt(hex.substring(2, 4), 16) / 255;
      const b = parseInt(hex.substring(4, 6), 16) / 255;
      color = rgb(r, g, b);
    }

    const matrix = getCumulativeMatrix(line);
    const [a, b, c, dVal, e, f] = matrix;
    const nx1 = a * x1 + c * y1 + e;
    const ny1 = b * x1 + dVal * y1 + f;
    const nx2 = a * x2 + c * y2 + e;
    const ny2 = b * x2 + dVal * y2 + f;

    page.drawLine({
      start: { x: nx1, y: height - ny1 },
      end: { x: nx2, y: height - ny2 },
      thickness: strokeWidth,
      color,
    });
  }

  return await pdfDoc.save();
}
