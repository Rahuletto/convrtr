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

const PAGE_HEIGHT_PX = Math.round((PAGE_HEIGHT_PT / PT_PER_INCH) * DPI * SCALE);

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

function canvasHasMeaningfulContent(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const stride = 16 * 4;
  for (let i = 0; i < data.length; i += stride) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a === 0) continue;
    if (r < 250 || g < 250 || b < 250) return true;
  }
  return false;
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

function htmlToPlainText(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const extracted = (doc.body.textContent ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (extracted.length > 0) return extracted;
  const coarse = html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return coarse.length > 0 ? coarse : "Unable to render HTML content. Showing fallback output.";
}

async function renderPlainTextPdf(text: string): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontSize = 11;
  const lineHeight = 15;
  const margin = 48;
  const usableWidth = PAGE_WIDTH_PT - margin * 2;
  const maxLines = Math.floor((PAGE_HEIGHT_PT - margin * 2) / lineHeight);

  const lines: string[] = [];
  for (const rawLine of text.split("\n")) {
    if (rawLine.length === 0) {
      lines.push("");
      continue;
    }

    const words = rawLine.split(/\s+/);
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= usableWidth) {
        line = candidate;
      } else {
        if (line) lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
  }

  const pageCount = Math.max(1, Math.ceil(lines.length / Math.max(1, maxLines)));
  for (let pageIndex = 0; pageIndex < pageCount; pageIndex++) {
    const page = pdfDoc.addPage([PAGE_WIDTH_PT, PAGE_HEIGHT_PT]);
    const start = pageIndex * maxLines;
    const end = Math.min(lines.length, start + maxLines);
    for (let i = start; i < end; i++) {
      const y = PAGE_HEIGHT_PT - margin - (i - start) * lineHeight;
      page.drawText(lines[i] ?? "", {
        x: margin,
        y,
        size: fontSize,
        font,
      });
    }
  }

  return await pdfDoc.save();
}

async function renderHtmlToPdf(fullHtml: string): Promise<Uint8Array> {
  const contentWidthPx = Math.round(((PAGE_WIDTH_PT - 56.69 * 2) / PT_PER_INCH) * DPI);
  const iframe = document.createElement("iframe");
  iframe.style.cssText = [
    "position:fixed",
    "left:-100000px",
    "top:0",
    `width:${contentWidthPx}px`,
    "height:10000px",
    "border:0",
    "background:#fff",
    "pointer-events:none",
    "z-index:-1",
  ].join(";");
  document.body.appendChild(iframe);

  try {
    await new Promise<void>((resolve, reject) => {
      iframe.onload = () => resolve();
      iframe.onerror = () => reject(new Error("Failed to initialize PDF render iframe"));
      iframe.srcdoc = fullHtml;
    });

    const frameWindow = iframe.contentWindow;
    const frameDocument = iframe.contentDocument;
    if (!frameWindow || !frameDocument || !frameDocument.body) {
      throw new Error("Failed to access PDF render iframe document");
    }
    if (frameDocument.fonts?.ready) {
      await frameDocument.fonts.ready;
    }
    await new Promise((resolve) => frameWindow.requestAnimationFrame(() => resolve(undefined)));
    await new Promise((resolve) => frameWindow.requestAnimationFrame(() => resolve(undefined)));

    const html2canvas = (await import("html2canvas")).default;
    const width = Math.max(
      1,
      Math.ceil(
        frameDocument.documentElement.scrollWidth ||
          frameDocument.body.scrollWidth ||
          contentWidthPx,
      ),
    );
    const height = Math.max(
      1,
      Math.ceil(
        frameDocument.documentElement.scrollHeight ||
          frameDocument.body.scrollHeight ||
          PAGE_HEIGHT_PX,
      ),
    );

    const fullCanvas = await html2canvas(frameDocument.body, {
      backgroundColor: "#ffffff",
      scale: SCALE,
      useCORS: true,
      logging: false,
      width,
      height,
      windowWidth: width,
      windowHeight: height,
    });
    if (!canvasHasMeaningfulContent(fullCanvas)) {
      throw new Error("HTML rendered to a blank canvas");
    }

    // Build PDF page by page
    const { PDFDocument } = await import("pdf-lib");
    const pdfDoc = await PDFDocument.create();

    const pageWidthPt = PAGE_WIDTH_PT;
    const pageHeightPt = PAGE_HEIGHT_PT;
    const pageCount = Math.ceil(fullCanvas.height / PAGE_HEIGHT_PX);

    for (let p = 0; p < pageCount; p++) {
      const srcY = p * PAGE_HEIGHT_PX;
      const srcH = Math.min(PAGE_HEIGHT_PX, fullCanvas.height - srcY);

      const pageCanvas = document.createElement("canvas");
      pageCanvas.width = fullCanvas.width;
      pageCanvas.height = srcH;
      const pageCtx = pageCanvas.getContext("2d")!;
      pageCtx.drawImage(fullCanvas, 0, srcY, fullCanvas.width, srcH, 0, 0, fullCanvas.width, srcH);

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
      const drawHeightPt = (srcH / fullCanvas.width) * pageWidthPt;
      pdfPage.drawImage(pngImage, {
        x: 0,
        y: pageHeightPt - drawHeightPt,
        width: pageWidthPt,
        height: drawHeightPt,
      });
    }

    return await pdfDoc.save();
  } finally {
    iframe.remove();
  }
}

export async function htmlToPdf(html: string): Promise<Uint8Array> {
  const contentWidthPx = Math.round(((PAGE_WIDTH_PT - 56.69 * 2) / PT_PER_INCH) * DPI);
  const fullHtml = buildFullDocument(html, contentWidthPx);
  try {
    return await renderHtmlToPdf(fullHtml);
  } catch (error) {
    console.warn("[htmlToPdf] primary renderer failed; retrying with sanitized HTML.", error);
    const safeHtml = sanitizeHtmlForCanvas(html);
    const safeDocument = buildFullDocument(safeHtml, contentWidthPx);
    try {
      return await renderHtmlToPdf(safeDocument);
    } catch (secondError) {
      if (isCanvasSecurityError(secondError)) {
        console.warn("[htmlToPdf] canvas tainted after sanitize; falling back to text-only PDF.");
      } else {
        console.warn(
          "[htmlToPdf] sanitized renderer failed; falling back to text-only PDF.",
          secondError,
        );
      }
      const fallbackText = htmlToPlainText(safeHtml) || htmlToPlainText(html);
      return await renderPlainTextPdf(fallbackText);
    }
  }
}
