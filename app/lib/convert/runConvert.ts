import type { FormatSpec } from "./formats";
import { yieldToMain } from "@/lib/compress/scheduler";
import { stripExtension, stripHtmlTags, stripMarkdownSyntax, convertData } from "./dataConvert";

export type ConvertProgressFn = (ratio: number) => void;

export interface ConvertResult {
  blob: Blob;
  filename: string;
}

export interface ConvertOptions {
  quality?: number;
  bitrate?: string;
  resolution?: string;
}

// Data format ids handled by the generic converter
const DATA_FORMATS = new Set(["json", "xml", "yaml", "yml", "toml", "csv", "xlsx"]);

export async function convertOne(
  file: File,
  source: FormatSpec,
  target: FormatSpec,
  options?: ConvertOptions,
  onProgress?: ConvertProgressFn,
): Promise<ConvertResult> {
  onProgress?.(0.05);
  await yieldToMain();

  if (source.id === target.id) {
    const buf = await file.arrayBuffer();
    return {
      blob: new Blob([buf as unknown as ArrayBuffer], { type: source.mime }),
      filename: `${stripExtension(file.name)}.${target.id}`,
    };
  }

  // Delegate all data-format sources to the generic converter
  // (handles json/xml/yaml/toml/csv/xlsx -> any supported target)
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

// ---------------------------------------------------------------------------
// Image conversions
// ---------------------------------------------------------------------------

async function convertImage(
  file: File,
  source: FormatSpec,
  target: FormatSpec,
  options?: ConvertOptions,
  onProgress?: ConvertProgressFn,
): Promise<ConvertResult> {
  onProgress?.(0.1);
  await yieldToMain();

  const { decodeImage, rasterizeVector } = await import("./decoders/image");
  const { encodeImage } = await import("./encoders/image");
  const { rasterToCsvRows, rasterToJson, rasterToAsciiText, rasterToHtml, rasterToSvg } =
    await import("./bridges/imageBridges");
  const { encodeCsv, encodeText, encodeJson } = await import("./encoders/serializers");

  onProgress?.(0.15);
  await yieldToMain();

  const decoded = await decodeImage(file, source);
  onProgress?.(0.45);
  await yieldToMain();

  const raster = decoded.kind === "raster" ? decoded : await rasterizeVector(decoded);
  onProgress?.(0.55);
  await yieldToMain();

  const base = stripExtension(file.name);

  if (target.kind === "image") {
    if (target.id === "svg") {
      const png = await encodeImage(raster, { ...target, id: "png" } as FormatSpec);
      const svg = rasterToSvg(raster, png.bytes);
      return {
        blob: new Blob([encodeText(svg) as unknown as ArrayBuffer], { type: target.mime }),
        filename: `${base}.svg`,
      };
    }
    const { bytes, mime } = await encodeImage(raster, target, options);
    onProgress?.(0.95);
    return {
      blob: new Blob([bytes as unknown as ArrayBuffer], { type: mime }),
      filename: `${base}.${target.id}`,
    };
  }

  if (target.id === "csv") {
    const table = rasterToCsvRows(raster);
    return {
      blob: new Blob([encodeCsv(table) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${base}.csv`,
    };
  }

  if (target.id === "json") {
    const data = rasterToJson(raster);
    return {
      blob: new Blob([encodeJson(data) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${base}.json`,
    };
  }

  if (target.id === "txt") {
    const text = rasterToAsciiText(raster);
    return {
      blob: new Blob([encodeText(text) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${base}.txt`,
    };
  }

  if (target.id === "md") {
    const ascii = rasterToAsciiText(raster);
    const md = `# ${base}\n\nOriginal: ${raster.width}x${raster.height} px\n\n\`\`\`\n${ascii.content}\n\`\`\`\n`;
    return {
      blob: new Blob([encodeText({ kind: "text", content: md }) as unknown as ArrayBuffer], {
        type: target.mime,
      }),
      filename: `${base}.md`,
    };
  }

  if (target.id === "html") {
    const { bytes: png } = await encodeImage(raster, { ...target, id: "png" } as FormatSpec);
    const html = rasterToHtml(raster, png, file.name);
    return {
      blob: new Blob([encodeText(html) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${base}.html`,
    };
  }

  if (target.id === "pdf") {
    const { convertImageToPdf } = await import("./bridges/pdfBridges");
    let bytes: Uint8Array;
    let type: "jpg" | "png";

    if (raster.kind === "raster" && (source.id === "jpg" || source.id === "jpeg")) {
      bytes = new Uint8Array(await file.arrayBuffer());
      type = "jpg";
    } else if (raster.kind === "raster" && source.id === "png") {
      bytes = new Uint8Array(await file.arrayBuffer());
      type = "png";
    } else {
      const pngRes = await encodeImage(
        raster,
        { id: "png", mime: "image/png" } as FormatSpec,
        options,
      );
      bytes = pngRes.bytes;
      type = "png";
    }

    const pdfBytes = await convertImageToPdf(bytes, type);
    return {
      blob: new Blob([pdfBytes as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${base}.pdf`,
    };
  }

  throw new Error(`Cannot convert image to ${target.label}`);
}

// ---------------------------------------------------------------------------
// PDF conversions
// ---------------------------------------------------------------------------

async function convertPdf(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { decodePdfPages, extractPdfText, extractPdfStructured } = await import("./decoders/pdf");
  const { encodeImage } = await import("./encoders/image");
  const { stitchPagesVertical, pdfTextToMarkdown, pdfTextToHtml } =
    await import("./bridges/pdfBridges");
  const { encodeText, encodeJson } = await import("./encoders/serializers");
  const base = stripExtension(file.name);

  if (target.kind === "image" && target.id !== "svg") {
    const pages = await decodePdfPages(file, 2);
    const stitched = stitchPagesVertical(pages);
    const { bytes, mime } = await encodeImage(stitched, target);
    return {
      blob: new Blob([bytes as unknown as ArrayBuffer], { type: mime }),
      filename: `${base}.${target.id}`,
    };
  }

  if (target.id === "txt") {
    const text = await extractPdfText(file);
    return {
      blob: new Blob([encodeText(text) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${base}.txt`,
    };
  }

  if (target.id === "md") {
    const text = await extractPdfText(file);
    const md = pdfTextToMarkdown(text, base);
    return {
      blob: new Blob([encodeText(md) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${base}.md`,
    };
  }

  if (target.id === "html") {
    const text = await extractPdfText(file);
    const html = pdfTextToHtml(text, base);
    return {
      blob: new Blob([encodeText(html) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${base}.html`,
    };
  }

  if (target.id === "json") {
    const data = await extractPdfStructured(file);
    return {
      blob: new Blob([encodeJson(data) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${base}.json`,
    };
  }

  throw new Error(`Cannot convert PDF to ${target.label}`);
}

// ---------------------------------------------------------------------------
// Audio / Video conversions
// ---------------------------------------------------------------------------

async function convertAudio(
  file: File,
  target: FormatSpec,
  options?: ConvertOptions,
): Promise<ConvertResult> {
  const { decodeAudio } = await import("./decoders/audio");
  const { encodeAudio } = await import("./encoders/audio");
  const base = stripExtension(file.name);

  const audioBytes = await decodeAudio(file);
  const encoded = await encodeAudio(audioBytes, target, options);

  return {
    blob: new Blob([encoded.bytes as unknown as ArrayBuffer], { type: target.mime }),
    filename: `${base}.${target.id}`,
  };
}

async function convertVideo(
  file: File,
  target: FormatSpec,
  options?: ConvertOptions,
): Promise<ConvertResult> {
  const { decodeVideoToAudio, decodeVideoToFrame } = await import("./decoders/video");
  const { convertVideoToVideoDirect } = await import("./encoders/video");
  const { encodeAudio } = await import("./encoders/audio");
  const { encodeImage } = await import("./encoders/image");
  const base = stripExtension(file.name);

  if (target.kind === "video") {
    const encoded = await convertVideoToVideoDirect(file, target, options);
    return {
      blob: new Blob([encoded.bytes as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${base}.${target.id}`,
    };
  }

  if (target.kind === "audio") {
    const audioBytes = await decodeVideoToAudio(file);
    const encoded = await encodeAudio(audioBytes, target, options);
    return {
      blob: new Blob([encoded.bytes as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${base}.${target.id}`,
    };
  }

  if (target.kind === "image") {
    const frame = await decodeVideoToFrame(file);
    const { bytes, mime } = await encodeImage(frame, target);
    return {
      blob: new Blob([bytes as unknown as ArrayBuffer], { type: mime }),
      filename: `${base}.${target.id}`,
    };
  }

  throw new Error(`Cannot convert video to ${target.label}`);
}

// ---------------------------------------------------------------------------
// Document conversions
// ---------------------------------------------------------------------------

async function convertDocx(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { decodeDocx } = await import("./decoders/docx");
  const { htmlToMarkdown } = await import("./encoders/html");
  const { encodeText, encodeJson } = await import("./encoders/serializers");
  const base = stripExtension(file.name);

  const html = await decodeDocx(file);

  if (target.id === "html") {
    return {
      blob: new Blob([encodeText(html) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${base}.html`,
    };
  }

  if (target.id === "md") {
    const md = await htmlToMarkdown(html.content);
    return {
      blob: new Blob([encodeText({ kind: "text", content: md }) as unknown as ArrayBuffer], {
        type: target.mime,
      }),
      filename: `${base}.md`,
    };
  }

  if (target.id === "txt") {
    return {
      blob: new Blob(
        [
          encodeText({
            kind: "text",
            content: stripHtmlTags(html.content),
          }) as unknown as ArrayBuffer,
        ],
        { type: target.mime },
      ),
      filename: `${base}.txt`,
    };
  }

  if (target.id === "json") {
    return {
      blob: new Blob(
        [encodeJson({ kind: "data", value: { html: html.content } }) as unknown as ArrayBuffer],
        { type: target.mime },
      ),
      filename: `${base}.json`,
    };
  }

  throw new Error(`Cannot convert DOCX to ${target.label}`);
}

async function convertHtml(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { htmlToMarkdown } = await import("./encoders/html");
  const { encodeText, encodeJson } = await import("./encoders/serializers");
  const base = stripExtension(file.name);
  const htmlContent = await file.text();

  if (target.id === "md") {
    const md = await htmlToMarkdown(htmlContent);
    return {
      blob: new Blob([encodeText({ kind: "text", content: md }) as unknown as ArrayBuffer], {
        type: target.mime,
      }),
      filename: `${base}.md`,
    };
  }

  if (target.id === "txt") {
    return {
      blob: new Blob(
        [
          encodeText({
            kind: "text",
            content: stripHtmlTags(htmlContent),
          }) as unknown as ArrayBuffer,
        ],
        { type: target.mime },
      ),
      filename: `${base}.txt`,
    };
  }

  if (target.id === "json") {
    return {
      blob: new Blob(
        [encodeJson({ kind: "data", value: { html: htmlContent } }) as unknown as ArrayBuffer],
        { type: target.mime },
      ),
      filename: `${base}.json`,
    };
  }

  if (target.id === "pdf") {
    return {
      blob: new Blob(
        [
          encodeText({
            kind: "text",
            content: stripHtmlTags(htmlContent),
          }) as unknown as ArrayBuffer,
        ],
        { type: target.mime },
      ),
      filename: `${base}.txt`,
    };
  }

  throw new Error(`Cannot convert HTML to ${target.label}`);
}

async function convertMarkdown(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { markdownToHtml } = await import("./encoders/html");
  const { encodeText, encodeJson } = await import("./encoders/serializers");
  const base = stripExtension(file.name);
  const mdContent = await file.text();

  if (target.id === "html") {
    const html = await markdownToHtml(mdContent);
    return {
      blob: new Blob([encodeText({ kind: "text", content: html }) as unknown as ArrayBuffer], {
        type: target.mime,
      }),
      filename: `${base}.html`,
    };
  }

  if (target.id === "txt") {
    return {
      blob: new Blob(
        [
          encodeText({
            kind: "text",
            content: stripMarkdownSyntax(mdContent),
          }) as unknown as ArrayBuffer,
        ],
        { type: target.mime },
      ),
      filename: `${base}.txt`,
    };
  }

  if (target.id === "json") {
    return {
      blob: new Blob(
        [encodeJson({ kind: "data", value: { markdown: mdContent } }) as unknown as ArrayBuffer],
        { type: target.mime },
      ),
      filename: `${base}.json`,
    };
  }

  if (target.id === "pdf") {
    return {
      blob: new Blob(
        [
          encodeText({
            kind: "text",
            content: stripMarkdownSyntax(mdContent),
          }) as unknown as ArrayBuffer,
        ],
        { type: target.mime },
      ),
      filename: `${base}.txt`,
    };
  }

  throw new Error(`Cannot convert Markdown to ${target.label}`);
}

async function convertText(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { textToHtml } = await import("./encoders/html");
  const { encodeText, encodeJson } = await import("./encoders/serializers");
  const base = stripExtension(file.name);
  const text = await file.text();

  if (target.id === "md") {
    return {
      blob: new Blob(
        [
          encodeText({
            kind: "text",
            content: text.replace(/\n/g, "  \n"),
          }) as unknown as ArrayBuffer,
        ],
        { type: target.mime },
      ),
      filename: `${base}.md`,
    };
  }

  if (target.id === "html") {
    const html = await textToHtml(text);
    return {
      blob: new Blob([encodeText({ kind: "text", content: html }) as unknown as ArrayBuffer], {
        type: target.mime,
      }),
      filename: `${base}.html`,
    };
  }

  if (target.id === "json") {
    return {
      blob: new Blob([encodeJson({ kind: "data", value: { text } }) as unknown as ArrayBuffer], {
        type: target.mime,
      }),
      filename: `${base}.json`,
    };
  }

  if (target.id === "pdf") {
    return {
      blob: new Blob([encodeText({ kind: "text", content: text }) as unknown as ArrayBuffer], {
        type: target.mime,
      }),
      filename: `${base}.txt`,
    };
  }

  throw new Error(`Cannot convert text to ${target.label}`);
}

async function convertEpub(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { decodeEpub } = await import("./decoders/epub");
  const { encodeText } = await import("./encoders/serializers");
  const base = stripExtension(file.name);
  const html = await decodeEpub(file);

  if (target.id === "html") {
    return {
      blob: new Blob([encodeText(html) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${base}.html`,
    };
  }

  if (target.id === "md") {
    return {
      blob: new Blob(
        [
          encodeText({
            kind: "text",
            content: stripHtmlTags(html.content),
          }) as unknown as ArrayBuffer,
        ],
        { type: target.mime },
      ),
      filename: `${base}.md`,
    };
  }

  if (target.id === "txt") {
    return {
      blob: new Blob(
        [
          encodeText({
            kind: "text",
            content: stripHtmlTags(html.content),
          }) as unknown as ArrayBuffer,
        ],
        { type: target.mime },
      ),
      filename: `${base}.txt`,
    };
  }

  throw new Error(`Cannot convert EPUB to ${target.label}`);
}
