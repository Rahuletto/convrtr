import type { FormatSpec } from "./formats";
import { stripExtension } from "./dataConvert";
import type { ConvertOptions, ConvertProgressFn } from "./core/types";
import { getGraph } from "./core/registry";
import { executeRoute } from "./core/execute";

export type { ConvertOptions, ConvertProgressFn };

export interface ConvertResult {
  blob: Blob;
  filename: string;
}

export async function convertOne(
  file: File,
  source: FormatSpec,
  target: FormatSpec,
  options?: ConvertOptions,
  onProgress?: ConvertProgressFn,
): Promise<ConvertResult> {
  onProgress?.(0.02);

  if (source.id === target.id) {
    const buf = await file.arrayBuffer();
    onProgress?.(1);
    return {
      blob: new Blob([buf as unknown as ArrayBuffer], { type: source.mime }),
      filename: `${stripExtension(file.name)}.${target.id}`,
    };
  }

  const graph = getGraph();
  const route = graph.bestRoute(source.id, target.id);

  console.log("[convertOne]", source.id, "->", target.id, "route:", route);

  if (route) {
    const output = await executeRoute(file, route, source, target, options, onProgress);
    return {
      blob: output.blob,
      filename: output.filename,
    };
  }

  console.warn("[convertOne] no graph route, trying legacy for", source.id, "->", target.id);
  return await convertLegacy(file, source, target, options, onProgress);
}

async function convertLegacy(
  file: File,
  source: FormatSpec,
  target: FormatSpec,
  options?: ConvertOptions,
  onProgress?: ConvertProgressFn,
): Promise<ConvertResult> {
  const { convertData } = await import("./dataConvert");

  onProgress?.(0.05);

  const DATA_FORMATS = new Set(["json", "xml", "yaml", "yml", "toml", "csv", "xlsx"]);
  if (DATA_FORMATS.has(source.id)) {
    return await convertData(file, source, target);
  }

  if (source.kind === "image") {
    return await convertImage(file, source, target, options, onProgress);
  }

  if (source.id === "pdf") {
    return await convertPdf(file, target);
  }

  if (source.kind === "audio") {
    return await convertAudio(file, target, options);
  }

  if (source.kind === "video") {
    return await convertVideo(file, target, options);
  }

  if (source.id === "docx") {
    return await convertDocx(file, target);
  }

  if (source.id === "html") {
    return await convertHtml(file, target);
  }

  if (source.id === "md") {
    return await convertMarkdown(file, target);
  }

  if (source.id === "txt") {
    return await convertText(file, target);
  }

  if (source.id === "epub") {
    return await convertEpub(file, target);
  }

  throw new Error(`No conversion path from ${source.label} to ${target.label}`);
}

async function convertImage(
  file: File,
  source: FormatSpec,
  target: FormatSpec,
  options?: ConvertOptions,
  onProgress?: ConvertProgressFn,
): Promise<ConvertResult> {
  const { getHandler } = await import("./core/registry");
  const handler = getHandler("builtin-image");
  if (!handler) throw new Error("builtin-image handler not registered");
  const output = await handler.convert({ file, source, target, options, onProgress });
  return { blob: output.blob, filename: output.filename };
}

async function convertPdf(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { getHandler } = await import("./core/registry");
  const handler = getHandler("builtin-pdf");
  if (!handler) throw new Error("builtin-pdf handler not registered");
  const output = await handler.convert({
    file,
    source: {
      id: "pdf",
      label: "PDF",
      aliases: [],
      kind: "document",
      mime: "application/pdf",
      lossless: true,
    },
    target,
  });
  return { blob: output.blob, filename: output.filename };
}

async function convertAudio(
  file: File,
  target: FormatSpec,
  options?: ConvertOptions,
): Promise<ConvertResult> {
  const { getHandler } = await import("./core/registry");
  const handler = getHandler("builtin-media");
  if (!handler) throw new Error("builtin-media handler not registered");
  const source = {
    id: "mp3",
    label: "MP3",
    aliases: [],
    kind: "audio" as const,
    mime: "audio/mpeg",
    lossless: false,
  };
  const output = await handler.convert({ file, source, target, options });
  return { blob: output.blob, filename: output.filename };
}

async function convertVideo(
  file: File,
  target: FormatSpec,
  options?: ConvertOptions,
): Promise<ConvertResult> {
  const { getHandler } = await import("./core/registry");
  const handler = getHandler("builtin-media");
  if (!handler) throw new Error("builtin-media handler not registered");
  const source = {
    id: "mp4",
    label: "MP4",
    aliases: [],
    kind: "video" as const,
    mime: "video/mp4",
    lossless: false,
  };
  const output = await handler.convert({ file, source, target, options });
  return { blob: output.blob, filename: output.filename };
}

async function convertDocx(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { getHandler } = await import("./core/registry");
  const handler = getHandler("office-envelope");
  if (!handler) throw new Error("office-envelope handler not registered");
  const source = {
    id: "docx",
    label: "DOCX",
    aliases: [],
    kind: "document" as const,
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    lossless: true,
  };
  const output = await handler.convert({ file, source, target });
  return { blob: output.blob, filename: output.filename };
}

async function convertHtml(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { getHandler } = await import("./core/registry");
  const handler = getHandler("builtin-document");
  if (!handler) throw new Error("builtin-document handler not registered");
  const source = {
    id: "html",
    label: "HTML",
    aliases: [],
    kind: "document" as const,
    mime: "text/html",
    lossless: false,
  };
  const output = await handler.convert({ file, source, target });
  return { blob: output.blob, filename: output.filename };
}

async function convertMarkdown(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { getHandler } = await import("./core/registry");
  const handler = getHandler("builtin-document");
  if (!handler) throw new Error("builtin-document handler not registered");
  const source = {
    id: "md",
    label: "Markdown",
    aliases: [],
    kind: "document" as const,
    mime: "text/markdown",
    lossless: false,
  };
  const output = await handler.convert({ file, source, target });
  return { blob: output.blob, filename: output.filename };
}

async function convertText(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { getHandler } = await import("./core/registry");
  const handler = getHandler("builtin-document");
  if (!handler) throw new Error("builtin-document handler not registered");
  const source = {
    id: "txt",
    label: "Text",
    aliases: [],
    kind: "text" as const,
    mime: "text/plain",
    lossless: true,
  };
  const output = await handler.convert({ file, source, target });
  return { blob: output.blob, filename: output.filename };
}

async function convertEpub(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { getHandler } = await import("./core/registry");
  const handler = getHandler("office-envelope");
  if (!handler) throw new Error("office-envelope handler not registered");
  const source = {
    id: "epub",
    label: "EPUB",
    aliases: [],
    kind: "document" as const,
    mime: "application/epub+zip",
    lossless: true,
  };
  const output = await handler.convert({ file, source, target });
  return { blob: output.blob, filename: output.filename };
}
