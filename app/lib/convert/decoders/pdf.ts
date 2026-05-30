/**
 * PDF decoder backed by pdf.js.
 */

import type { RasterIR, TextIR, DataIR } from "@/lib/convert/ir";
import { reportIndexProgress, type ProgressReporter } from "@/lib/convert/progress";

let pdfjsModule: Promise<typeof import("pdfjs-dist")> | null = null;

async function getPdfjs(): Promise<typeof import("pdfjs-dist")> {
  if (!pdfjsModule) {
    pdfjsModule = (async () => {
      const mod = await import("pdfjs-dist");
      mod.GlobalWorkerOptions.workerSrc = "/assets/pdfjs/pdf.worker.min.mjs";
      return mod;
    })();
  }
  return pdfjsModule;
}

async function loadDocument(file: File) {
  const pdfjs = await getPdfjs();
  const buf = await file.arrayBuffer();
  const data = new Uint8Array(buf.byteLength);
  data.set(new Uint8Array(buf));
  return pdfjs.getDocument({ data }).promise;
}

export async function decodePdfPages(
  file: File,
  scale = 2,
  onProgress?: ProgressReporter,
): Promise<RasterIR[]> {
  const doc = await loadDocument(file);
  const out: RasterIR[] = [];
  try {
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const viewport = page.getViewport({ scale });
      const w = Math.max(1, Math.ceil(viewport.width));
      const h = Math.max(1, Math.ceil(viewport.height));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("pdf decode: no 2d context");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const data = ctx.getImageData(0, 0, w, h);
      out.push({ kind: "raster", width: w, height: h, data: data.data });
      page.cleanup();
      reportIndexProgress(onProgress, p - 1, doc.numPages);
    }
  } finally {
    await doc.destroy();
  }
  return out;
}

export async function extractPdfText(
  file: File,
  onProgress?: ProgressReporter,
): Promise<TextIR> {
  const doc = await loadDocument(file);
  try {
    const pages: string[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const items = content.items as Array<{ str?: string; hasEOL?: boolean }>;
      let pageText = "";
      for (const it of items) {
        if (typeof it.str === "string") pageText += it.str;
        if (it.hasEOL) pageText += "\n";
        else pageText += " ";
      }
      pages.push(pageText.replace(/[ \t]+/g, " ").trim());
      page.cleanup();
      reportIndexProgress(onProgress, p - 1, doc.numPages);
    }
    return { kind: "text", content: pages.join("\n\n\f\n\n") };
  } finally {
    await doc.destroy();
  }
}

export async function extractPdfStructured(
  file: File,
  onProgress?: ProgressReporter,
): Promise<DataIR> {
  const doc = await loadDocument(file);
  try {
    const pages: Array<{ number: number; text: string }> = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const text = (content.items as Array<{ str?: string }>)
        .map((it) => it.str ?? "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      pages.push({ number: p, text });
      page.cleanup();
      reportIndexProgress(onProgress, p - 1, doc.numPages);
    }
    return {
      kind: "data",
      value: {
        pageCount: doc.numPages,
        pages,
      },
    };
  } finally {
    await doc.destroy();
  }
}
