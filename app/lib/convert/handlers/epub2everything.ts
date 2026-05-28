import type {
  ConversionEdge,
  ConversionHandler,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { stripExtension } from "@/lib/convert/dataConvert";
import { lookupFormat } from "@/lib/convert/formats";

const edges: ConversionEdge[] = [
  { from: "epub", to: "html", cost: 1.2, handlerId: "epub2everything", lossless: false },
  { from: "epub", to: "pdf", cost: 1.3, handlerId: "epub2everything", lossless: false },
];

interface ManifestItem {
  href: string;
  mediaType: string;
}

function normalizePath(path: string): string {
  const cleaned = path.replace(/\\/g, "/");
  const parts = cleaned.split("/");
  const out: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      out.pop();
      continue;
    }
    out.push(part);
  }
  return out.join("/");
}

function dirname(path: string): string {
  const idx = path.lastIndexOf("/");
  return idx >= 0 ? path.slice(0, idx) : "";
}

function resolveRelative(baseDir: string, href: string): string {
  if (!href) return "";
  return normalizePath(`${baseDir}/${href}`);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function guessMime(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  if (lower.endsWith(".woff")) return "font/woff";
  if (lower.endsWith(".woff2")) return "font/woff2";
  if (lower.endsWith(".ttf")) return "font/ttf";
  if (lower.endsWith(".otf")) return "font/otf";
  return "application/octet-stream";
}

function inlineChapterResources(
  chapterHtml: string,
  chapterPath: string,
  dataUrlByPath: Map<string, string>,
): string {
  const chapterDir = dirname(chapterPath);
  return chapterHtml.replace(
    /\b(src|href)\s*=\s*["']([^"']+)["']/gi,
    (full, attr, rawValue: string) => {
      if (
        rawValue.startsWith("data:") ||
        rawValue.startsWith("http://") ||
        rawValue.startsWith("https://") ||
        rawValue.startsWith("#") ||
        rawValue.startsWith("mailto:")
      ) {
        return full;
      }
      const resolved = resolveRelative(chapterDir, rawValue.split("#")[0].split("?")[0]);
      const dataUrl = dataUrlByPath.get(resolved);
      if (!dataUrl) return full;
      return `${attr}="${dataUrl}"`;
    },
  );
}

function inlineCssUrls(css: string, cssPath: string, dataUrlByPath: Map<string, string>): string {
  const cssDir = dirname(cssPath);
  return css.replace(/url\(([^)]+)\)/gi, (full, raw: string) => {
    const value = raw.trim().replace(/^['"]|['"]$/g, "");
    if (
      !value ||
      value.startsWith("data:") ||
      value.startsWith("http://") ||
      value.startsWith("https://")
    ) {
      return full;
    }
    const resolved = resolveRelative(cssDir, value.split("#")[0].split("?")[0]);
    const dataUrl = dataUrlByPath.get(resolved);
    if (!dataUrl) return full;
    return `url("${dataUrl}")`;
  });
}

function extractBodyFragment(html: string): string {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const bodyInner = parsed.body?.innerHTML?.trim();
  if (bodyInner && bodyInner.length > 0) return bodyInner;
  return html;
}

function extractStyleBlocks(html: string): string[] {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  return Array.from(parsed.querySelectorAll("style"))
    .map((styleEl) => styleEl.textContent?.trim() ?? "")
    .filter((css) => css.length > 0);
}

async function epubToStyledHtml(file: File): Promise<string> {
  const { unzipSync } = await import("fflate");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const zip = unzipSync(bytes);
  const textDecoder = new TextDecoder();

  const containerBytes = zip["META-INF/container.xml"];
  if (!containerBytes) {
    throw new Error("Invalid EPUB: missing META-INF/container.xml");
  }
  const containerXml = textDecoder.decode(containerBytes);
  const containerDoc = new DOMParser().parseFromString(containerXml, "application/xml");
  const rootfilePath = containerDoc.querySelector("rootfile")?.getAttribute("full-path");
  if (!rootfilePath) {
    throw new Error("Invalid EPUB: missing OPF rootfile path");
  }

  const normalizedRootfilePath = normalizePath(rootfilePath);
  const opfBytes = zip[normalizedRootfilePath];
  if (!opfBytes) {
    throw new Error(`Invalid EPUB: missing package file ${normalizedRootfilePath}`);
  }

  const opfText = textDecoder.decode(opfBytes);
  const opfDoc = new DOMParser().parseFromString(opfText, "application/xml");
  const opfDir = dirname(normalizedRootfilePath);

  const manifest = new Map<string, ManifestItem>();
  opfDoc.querySelectorAll("manifest > item").forEach((item) => {
    const id = item.getAttribute("id");
    const href = item.getAttribute("href");
    const mediaType = item.getAttribute("media-type");
    if (!id || !href || !mediaType) return;
    manifest.set(id, {
      href: resolveRelative(opfDir, href),
      mediaType,
    });
  });

  const chapterPaths: string[] = [];
  opfDoc.querySelectorAll("spine > itemref").forEach((itemref) => {
    const idref = itemref.getAttribute("idref");
    if (!idref) return;
    const entry = manifest.get(idref);
    if (!entry) return;
    if (
      entry.mediaType.includes("xhtml") ||
      entry.mediaType.includes("html") ||
      entry.href.endsWith(".xhtml") ||
      entry.href.endsWith(".html")
    ) {
      chapterPaths.push(entry.href);
    }
  });

  const dataUrlByPath = new Map<string, string>();
  for (const entry of manifest.values()) {
    if (
      entry.mediaType.startsWith("image/") ||
      entry.mediaType.startsWith("font/") ||
      entry.mediaType === "application/font-woff" ||
      entry.mediaType === "application/vnd.ms-opentype"
    ) {
      const asset = zip[entry.href];
      if (!asset) continue;
      const mime = entry.mediaType || guessMime(entry.href);
      dataUrlByPath.set(entry.href, `data:${mime};base64,${bytesToBase64(asset)}`);
    }
  }

  const cssBlocks: string[] = [];
  for (const entry of manifest.values()) {
    if (entry.mediaType !== "text/css") continue;
    const cssBytes = zip[entry.href];
    if (!cssBytes) continue;
    const rawCss = textDecoder.decode(cssBytes);
    cssBlocks.push(inlineCssUrls(rawCss, entry.href, dataUrlByPath));
  }

  const chapterBodies: string[] = [];
  const chapterInlineStyles: string[] = [];
  for (const chapterPath of chapterPaths) {
    const chapterBytes = zip[chapterPath];
    if (!chapterBytes) continue;
    const chapterText = textDecoder.decode(chapterBytes);
    const inlined = inlineChapterResources(chapterText, chapterPath, dataUrlByPath);
    const bodyFragment = extractBodyFragment(inlined);
    chapterInlineStyles.push(...extractStyleBlocks(inlined));
    chapterBodies.push(`<section class="epub-chapter">${bodyFragment}</section>`);
  }

  if (chapterBodies.length === 0) {
    throw new Error("Invalid EPUB: no readable chapter content found");
  }

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    body { margin: 24px; line-height: 1.45; }
    .epub-chapter { break-after: page; page-break-after: always; }
    ${cssBlocks.join("\n")}
    ${chapterInlineStyles.join("\n")}
  </style>
</head>
<body>
${chapterBodies.join("\n")}
</body>
</html>`;
}

export const epub2everythingHandler: ConversionHandler = {
  id: "epub2everything",
  label: "EPUB2Everything",
  edges,

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    if (input.source.id !== "epub" || (input.target.id !== "html" && input.target.id !== "pdf")) {
      throw new Error(
        `epub2everything: unsupported conversion ${input.source.id} -> ${input.target.id}`,
      );
    }
    input.onProgress?.(0.1);
    const html = await epubToStyledHtml(input.file);
    const base = stripExtension(input.file.name);
    if (input.target.id === "pdf") {
      input.onProgress?.(0.7);
      const { htmlToPdf } = await import("@/lib/convert/encoders/pdf");
      const pdfBytes = await htmlToPdf(html);
      input.onProgress?.(0.95);
      return {
        blob: new Blob([pdfBytes], { type: "application/pdf" }),
        filename: `${base}.pdf`,
        format: lookupFormat("pdf")!,
      };
    }
    input.onProgress?.(0.95);
    return {
      blob: new Blob([html], { type: "text/html" }),
      filename: `${base}.html`,
      format: lookupFormat("html")!,
    };
  },
};

export default epub2everythingHandler;
