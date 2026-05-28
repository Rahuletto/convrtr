/**
 * HTML-to-PDF encoder.
 * Renders HTML using the browser engine via SVG foreignObject,
 * captures to canvas, and assembles a multi-page PDF with pdf-lib.
 */

const PAGE_WIDTH_PT = 595.28;
const PAGE_HEIGHT_PT = 841.89;
const DPI = 96;
const PT_PER_INCH = 72;
const SCALE = 2;

const PAGE_WIDTH_PX = Math.round((PAGE_WIDTH_PT / PT_PER_INCH) * DPI * SCALE);
const PAGE_HEIGHT_PX = Math.round((PAGE_HEIGHT_PT / PT_PER_INCH) * DPI * SCALE);

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildFullDocument(html: string, contentWidthPx: number): string {
  const marginPx = Math.round((56.69 / PT_PER_INCH) * DPI);
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{
  width:${contentWidthPx}px;
  padding:${marginPx}px;
  font-family:Helvetica,Arial,sans-serif;
  font-size:11pt;
  line-height:1.4;
  color:#000;
  overflow:hidden;
}
table{border-collapse:collapse;width:100%}
td{border:1px solid #000;padding:4px}
img{max-width:100%}
h1{font-size:20pt;margin:12pt 0 6pt}
h2{font-size:16pt;margin:10pt 0 5pt}
h3{font-size:14pt;margin:8pt 0 4pt}
h4{font-size:12pt;margin:6pt 0 3pt}
h5,h6{font-size:11pt;margin:4pt 0 2pt}
p{margin:4pt 0}
ul,ol{margin:4pt 0;padding-left:20pt}
</style></head><body>${html}</body></html>`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function sanitizeHtmlForCanvas(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");

  // External or embedded media can taint canvas during foreignObject rendering.
  for (const el of doc.querySelectorAll("img,video,audio,iframe,object,embed,canvas,svg")) {
    el.remove();
  }

  for (const link of doc.querySelectorAll("link[rel='stylesheet']")) {
    link.remove();
  }

  for (const styleEl of doc.querySelectorAll("style")) {
    const css = styleEl.textContent ?? "";
    styleEl.textContent = css.replace(/url\((?!['"]?data:)[^)]+\)/gi, "none");
  }

  for (const el of doc.querySelectorAll<HTMLElement>("[style]")) {
    const style = el.getAttribute("style") ?? "";
    el.setAttribute("style", style.replace(/url\((?!['"]?data:)[^)]+\)/gi, "none"));
  }

  return doc.body.innerHTML;
}

function isCanvasSecurityError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error.name === "SecurityError" || /tainted canvases/i.test(error.message);
}

async function renderHtmlToPdf(fullHtml: string): Promise<Uint8Array> {
  const contentWidthPx = Math.round((PAGE_WIDTH_PT - 56.69 * 2) / PT_PER_INCH * DPI);

  // Measure content height by rendering in a hidden div
  const measureDiv = document.createElement("div");
  measureDiv.style.cssText = `position:fixed;left:-9999px;top:0;width:${contentWidthPx}px;visibility:hidden;pointer-events:none`;
  measureDiv.innerHTML = fullHtml;
  document.body.appendChild(measureDiv);
  const contentHeightPx = measureDiv.scrollHeight;
  document.body.removeChild(measureDiv);

  const totalHeightPx = Math.max(contentHeightPx, PAGE_HEIGHT_PX);
  const pageCount = Math.ceil(totalHeightPx / PAGE_HEIGHT_PX);

  // Render full content as SVG foreignObject image
  const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_WIDTH_PX}" height="${Math.max(totalHeightPx * SCALE, PAGE_HEIGHT_PX)}">
    <foreignObject width="100%" height="100%">
      ${escapeXml(fullHtml)}
    </foreignObject>
  </svg>`;

  const svgBlob = new Blob([svgContent], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  let img: HTMLImageElement;
  try {
    img = await loadImage(url);
  } finally {
    URL.revokeObjectURL(url);
  }

  // Draw to full-height canvas
  const fullCanvas = document.createElement("canvas");
  fullCanvas.width = PAGE_WIDTH_PX;
  fullCanvas.height = Math.max(img.naturalHeight, PAGE_HEIGHT_PX);
  const ctx = fullCanvas.getContext("2d")!;
  ctx.scale(SCALE, SCALE);
  ctx.drawImage(img, 0, 0);

  // Build PDF page by page
  const { PDFDocument } = await import("pdf-lib");
  const pdfDoc = await PDFDocument.create();

  const pageWidthPt = PAGE_WIDTH_PT;
  const pageHeightPt = PAGE_HEIGHT_PT;

  for (let p = 0; p < pageCount; p++) {
    const srcY = p * PAGE_HEIGHT_PX;
    const srcH = Math.min(PAGE_HEIGHT_PX, fullCanvas.height - srcY);

    const pageCanvas = document.createElement("canvas");
    pageCanvas.width = PAGE_WIDTH_PX;
    pageCanvas.height = srcH;
    const pageCtx = pageCanvas.getContext("2d")!;
    pageCtx.drawImage(fullCanvas, 0, srcY, PAGE_WIDTH_PX, srcH, 0, 0, PAGE_WIDTH_PX, srcH);

    const pageBlob = await new Promise<Blob>((resolve, reject) => {
      try {
        pageCanvas.toBlob((b) => {
          if (!b) {
            reject(new Error("Failed to render page PNG blob"));
            return;
          }
          resolve(b);
        }, "image/png");
      } catch (error) {
        reject(error);
      }
    });
    const pageBytes = new Uint8Array(await pageBlob.arrayBuffer());
    const pngImage = await pdfDoc.embedPng(pageBytes);

    const pdfPage = pdfDoc.addPage([pageWidthPt, pageHeightPt]);
    pdfPage.drawImage(pngImage, {
      x: 0,
      y: pageHeightPt - (srcH / SCALE / PT_PER_INCH * PT_PER_INCH),
      width: pageWidthPt,
      height: srcH / SCALE,
    });
  }

  return await pdfDoc.save();
}

export async function htmlToPdf(html: string): Promise<Uint8Array> {
  const contentWidthPx = Math.round((PAGE_WIDTH_PT - 56.69 * 2) / PT_PER_INCH * DPI);
  const fullHtml = buildFullDocument(html, contentWidthPx);
  try {
    return await renderHtmlToPdf(fullHtml);
  } catch (error) {
    if (!isCanvasSecurityError(error)) throw error;
    console.warn("[htmlToPdf] canvas tainted; retrying with sanitized HTML.");
    const safeHtml = sanitizeHtmlForCanvas(html);
    const safeDocument = buildFullDocument(safeHtml, contentWidthPx);
    return await renderHtmlToPdf(safeDocument);
  }
}
