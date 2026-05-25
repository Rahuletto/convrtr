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
  const height =
    pages.reduce((sum, p) => sum + p.height, 0) + gutter * (pages.length - 1);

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
      out.set(
        page.data.subarray(srcOff, srcOff + page.width * 4),
        dstOff,
      );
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
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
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
): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const pdfDoc = await PDFDocument.create();
  
  let img;
  if (imageType === "jpg") {
    img = await pdfDoc.embedJpg(imageBytes);
  } else {
    img = await pdfDoc.embedPng(imageBytes);
  }
  
  const { width, height } = img.scale(1);
  const page = pdfDoc.addPage([width, height]);
  page.drawImage(img, {
    x: 0,
    y: 0,
    width,
    height,
  });
  
  return await pdfDoc.save();
}
