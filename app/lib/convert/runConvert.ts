import type { FormatSpec } from "./formats";
import { yieldToMain } from "@/lib/compress/scheduler";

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
      blob: new Blob([buf], { type: source.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.${target.id}`,
    };
  }

  // Image conversions
  if (source.kind === "image") {
    return await convertImage(file, source, target, options, onProgress);
  }

  // PDF conversions
  if (source.id === "pdf") {
    return await convertPdf(file, target);
  }

  // Audio conversions
  if (source.kind === "audio") {
    return await convertAudio(file, target, options);
  }

  // Video conversions
  if (source.kind === "video") {
    return await convertVideo(file, target, options);
  }

  // DOCX conversions
  if (source.id === "docx") {
    return await convertDocx(file, target);
  }

  // HTML conversions
  if (source.id === "html") {
    return await convertHtml(file, target);
  }

  // Markdown conversions
  if (source.id === "md") {
    return await convertMarkdown(file, target);
  }

  // Text conversions
  if (source.id === "txt") {
    return await convertText(file, target);
  }

  // CSV conversions
  if (source.id === "csv") {
    return await convertCsv(file, target);
  }

  // XLSX conversions
  if (source.id === "xlsx") {
    return await convertXlsx(file, target);
  }

  // JSON conversions
  if (source.id === "json") {
    return await convertJson(file, target);
  }

  // XML conversions
  if (source.id === "xml") {
    return await convertXml(file, target);
  }

  // YAML conversions
  if (source.id === "yaml" || source.id === "yml") {
    return await convertYaml(file, target);
  }

  // TOML conversions
  if (source.id === "toml") {
    return await convertToml(file, target);
  }

  // EPUB conversions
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
  onProgress?.(0.1);
  await yieldToMain();

  const { decodeImage, rasterizeVector } = await import("./decoders/image");
  const { encodeImage } = await import("./encoders/image");
  const {
    rasterToCsvRows,
    rasterToJson,
    rasterToAsciiText,
    rasterToHtml,
    rasterToSvg,
  } = await import("./bridges/imageBridges");
  const { encodeCsv, encodeText, encodeJson } = await import("./encoders/serializers");

  onProgress?.(0.15);
  await yieldToMain();

  const decoded = await decodeImage(file, source);
  onProgress?.(0.45);
  await yieldToMain();

  const raster =
    decoded.kind === "raster" ? decoded : await rasterizeVector(decoded);
  onProgress?.(0.55);
  await yieldToMain();

  if (target.kind === "image") {
    if (target.id === "svg") {
      const png = await encodeImage(raster, { ...target, id: "png" } as FormatSpec);
      const svg = rasterToSvg(raster, png.bytes);
      return {
        blob: new Blob([encodeText(svg) as unknown as ArrayBuffer], { type: target.mime }),
        filename: `${file.name.replace(/\.[^/.]+$/, "")}.svg`,
      };
    }
    const { bytes, mime } = await encodeImage(raster, target, options);
    onProgress?.(0.95);
    return {
      blob: new Blob([bytes as unknown as ArrayBuffer], { type: mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.${target.id}`,
    };
  }

  if (target.id === "csv") {
    const table = rasterToCsvRows(raster);
    return {
      blob: new Blob([encodeCsv(table) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.csv`,
    };
  }

  if (target.id === "json") {
    const data = rasterToJson(raster);
    return {
      blob: new Blob([encodeJson(data) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.json`,
    };
  }

  if (target.id === "txt") {
    const text = rasterToAsciiText(raster);
    return {
      blob: new Blob([encodeText(text) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.txt`,
    };
  }

  if (target.id === "md") {
    const ascii = rasterToAsciiText(raster);
    const md = `# ${file.name.replace(/\.[^/.]+$/, "")}\n\nOriginal: ${raster.width}×${raster.height} px\n\n\`\`\`\n${ascii.content}\n\`\`\`\n`;
    return {
      blob: new Blob([encodeText({ kind: "text", content: md }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.md`,
    };
  }

  if (target.id === "html") {
    const { bytes: png } = await encodeImage(raster, { ...target, id: "png" } as FormatSpec);
    const html = rasterToHtml(raster, png, file.name);
    return {
      blob: new Blob([encodeText(html) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.html`,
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
      const pngRes = await encodeImage(raster, { id: "png", mime: "image/png" } as FormatSpec, options);
      bytes = pngRes.bytes;
      type = "png";
    }

    const pdfBytes = await convertImageToPdf(bytes, type);
    return {
      blob: new Blob([pdfBytes], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.pdf`,
    };
  }

  throw new Error(`Cannot convert image to ${target.label}`);
}

async function convertPdf(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { decodePdfPages, extractPdfText, extractPdfStructured } = await import("./decoders/pdf");
  const { encodeImage } = await import("./encoders/image");
  const { stitchPagesVertical } = await import("./bridges/pdfBridges");
  const { encodeCsv, encodeText, encodeJson } = await import("./encoders/serializers");

  if (target.kind === "image" && target.id !== "svg") {
    const pages = await decodePdfPages(file, 2);
    const stitched = stitchPagesVertical(pages);
    const { bytes, mime } = await encodeImage(stitched, target);
    return {
      blob: new Blob([bytes as unknown as ArrayBuffer], { type: mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.${target.id}`,
    };
  }

  if (target.id === "txt") {
    const text = await extractPdfText(file);
    return {
      blob: new Blob([encodeText(text) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.txt`,
    };
  }

  if (target.id === "md") {
    const text = await extractPdfText(file);
    const { pdfTextToMarkdown } = await import("./bridges/pdfBridges");
    const md = pdfTextToMarkdown(text, file.name.replace(/\.[^/.]+$/, ""));
    return {
      blob: new Blob([encodeText(md) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.md`,
    };
  }

  if (target.id === "html") {
    const text = await extractPdfText(file);
    const { pdfTextToHtml } = await import("./bridges/pdfBridges");
    const html = pdfTextToHtml(text, file.name.replace(/\.[^/.]+$/, ""));
    return {
      blob: new Blob([encodeText(html) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.html`,
    };
  }

  if (target.id === "json") {
    const data = await extractPdfStructured(file);
    return {
      blob: new Blob([encodeJson(data) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.json`,
    };
  }
  throw new Error(`Cannot convert PDF to ${target.label}`);
}

async function convertAudio(file: File, target: FormatSpec, options?: ConvertOptions): Promise<ConvertResult> {
  const { decodeAudio } = await import("./decoders/audio");
  const { encodeAudio } = await import("./encoders/audio");

  const audioBytes = await decodeAudio(file);
  const encoded = await encodeAudio(audioBytes, target, options);

  return {
    blob: new Blob([encoded.bytes as unknown as ArrayBuffer], { type: target.mime }),
    filename: `${file.name.replace(/\.[^/.]+$/, "")}.${target.id}`,
  };
}
async function convertVideo(file: File, target: FormatSpec, options?: ConvertOptions): Promise<ConvertResult> {
  const { decodeVideoToAudio, decodeVideoToFrame } = await import("./decoders/video");
  const { encodeAudio, convertVideoToVideoDirect } = await import("./encoders/video");
  const { encodeImage } = await import("./encoders/image");

  if (target.kind === "video") {
    const encoded = await convertVideoToVideoDirect(file, target, options);
    return {
      blob: new Blob([encoded.bytes as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.${target.id}`,
    };
  }

  if (target.kind === "audio") {
    const audioBytes = await decodeVideoToAudio(file);
    const encoded = await encodeAudio(audioBytes, target, options);
    return {
      blob: new Blob([encoded.bytes as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.${target.id}`,
    };
  }

  if (target.kind === "image") {
    const frame = await decodeVideoToFrame(file);
    const { bytes, mime } = await encodeImage(frame, target);
    return {
      blob: new Blob([bytes as unknown as ArrayBuffer], { type: mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.${target.id}`,
    };
  }
  throw new Error(`Cannot convert video to ${target.label}`);
}

async function convertDocx(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { decodeDocx } = await import("./decoders/docx");
  const { htmlToMarkdown } = await import("./encoders/html");
  const { encodeText, encodeJson } = await import("./encoders/serializers");

  const html = await decodeDocx(file);

  if (target.id === "html") {
    return {
      blob: new Blob([encodeText(html) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.html`,
    };
  }

  if (target.id === "md") {
    const md = await htmlToMarkdown(html.content);
    return {
      blob: new Blob([encodeText({ kind: "text", content: md }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.md`,
    };
  }

  if (target.id === "txt") {
    const text = html.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return {
      blob: new Blob([encodeText({ kind: "text", content: text }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.txt`,
    };
  }

  if (target.id === "json") {
    const data = { kind: "data", value: { html: html.content } };
    return {
      blob: new Blob([encodeJson(data) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.json`,
    };
  }

  throw new Error(`Cannot convert DOCX to ${target.label}`);
}

async function convertHtml(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { htmlToMarkdown } = await import("./encoders/html");
  const { encodeText, encodeJson } = await import("./encoders/serializers");

  const htmlContent = await file.text();

  if (target.id === "md") {
    const md = await htmlToMarkdown(htmlContent);
    return {
      blob: new Blob([encodeText({ kind: "text", content: md }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.md`,
    };
  }

  if (target.id === "txt") {
    const text = htmlContent.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return {
      blob: new Blob([encodeText({ kind: "text", content: text }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.txt`,
    };
  }

  if (target.id === "json") {
    const data = { kind: "data", value: { html: htmlContent } };
    return {
      blob: new Blob([encodeJson(data) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.json`,
    };
  }

  if (target.id === "pdf") {
    const text = htmlContent.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return {
      blob: new Blob([encodeText({ kind: "text", content: text }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.txt`,
    };
  }

  throw new Error(`Cannot convert HTML to ${target.label}`);
}

async function convertMarkdown(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { markdownToHtml } = await import("./encoders/html");
  const { encodeText, encodeJson } = await import("./encoders/serializers");

  const mdContent = await file.text();

  if (target.id === "html") {
    const html = await markdownToHtml(mdContent);
    return {
      blob: new Blob([encodeText({ kind: "text", content: html }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.html`,
    };
  }

  if (target.id === "txt") {
    const text = mdContent
      .replace(/[#*_~`]/g, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
      .replace(/\n\s*\n/g, "\n\n")
      .trim();
    return {
      blob: new Blob([encodeText({ kind: "text", content: text }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.txt`,
    };
  }

  if (target.id === "json") {
    const data = { kind: "data", value: { markdown: mdContent } };
    return {
      blob: new Blob([encodeJson(data) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.json`,
    };
  }

  if (target.id === "pdf") {
    const text = mdContent
      .replace(/[#*_~`]/g, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
      .replace(/\n\s*\n/g, "\n\n")
      .trim();
    return {
      blob: new Blob([encodeText({ kind: "text", content: text }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.txt`,
    };
  }

  throw new Error(`Cannot convert Markdown to ${target.label}`);
}

async function convertText(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { textToHtmlDocument } = await import("./encoders/html");
  const { encodeText, encodeJson } = await import("./encoders/serializers");

  const text = await file.text();

  if (target.id === "md") {
    const md = text.replace(/\n/g, "  \n");
    return {
      blob: new Blob([encodeText({ kind: "text", content: md }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.md`,
    };
  }

  if (target.id === "html") {
    const html = textToHtmlDocument(text);
    return {
      blob: new Blob([encodeText(html) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.html`,
    };
  }

  if (target.id === "json") {
    const data = { kind: "data", value: { text } };
    return {
      blob: new Blob([encodeJson(data) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.json`,
    };
  }

  if (target.id === "pdf") {
    return {
      blob: new Blob([encodeText({ kind: "text", content: text }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.txt`,
    };
  }

  throw new Error(`Cannot convert text to ${target.label}`);
}

async function convertCsv(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { encodeXlsxFromTabular } = await import("./encoders/tabular");
  const { encodeCsv, encodeText, encodeJson } = await import("./encoders/serializers");
  const { csvToJson, jsonToHtml, jsonToMarkdown } = await import("./bridges/allBridges");

  const text = await file.text();
  const rows = text.split("\r\n").map(line => line.split(","));
  const table = { kind: "tabular", rows } as const;

  if (target.id === "xlsx") {
    const bytes = await encodeXlsxFromTabular(table);
    return {
      blob: new Blob([bytes as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.xlsx`,
    };
  }

  if (target.id === "json") {
    const data = csvToJson(table);
    if (data) {
      return {
        blob: new Blob([encodeJson(data) as unknown as ArrayBuffer], { type: target.mime }),
        filename: `${file.name.replace(/\.[^/.]+$/, "")}.json`,
      };
    }
  }

  if (target.id === "html") {
    const data = csvToJson(table);
    if (data) {
      const html = jsonToHtml(data);
      return {
        blob: new Blob([encodeText(html) as unknown as ArrayBuffer], { type: target.mime }),
        filename: `${file.name.replace(/\.[^/.]+$/, "")}.html`,
      };
    }
  }

  if (target.id === "md") {
    const data = csvToJson(table);
    if (data) {
      const md = jsonToMarkdown(data);
      return {
        blob: new Blob([encodeText(md) as unknown as ArrayBuffer], { type: target.mime }),
        filename: `${file.name.replace(/\.[^/.]+$/, "")}.md`,
      };
    }
  }

  if (target.id === "txt") {
    const data = csvToJson(table);
    if (data) {
      const md = jsonToMarkdown(data);
      return {
        blob: new Blob([encodeText(md) as unknown as ArrayBuffer], { type: target.mime }),
        filename: `${file.name.replace(/\.[^/.]+$/, "")}.txt`,
      };
    }
  }

  throw new Error(`Cannot convert CSV to ${target.label}`);
}

async function convertXlsx(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { encodeCsv, encodeText, encodeJson } = await import("./encoders/serializers");
  const { jsonToHtml, jsonToMarkdown } = await import("./bridges/allBridges");

  const arrayBuffer = await file.arrayBuffer();
  const XLSX = (await import("xlsx")).default;
  const workbook = XLSX.read(new Uint8Array(arrayBuffer));
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const jsonData = XLSX.utils.sheet_to_json(firstSheet);

  if (target.id === "csv") {
    const ws = XLSX.utils.json_to_sheet(jsonData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
    const bytes = XLSX.write(wb, { type: "array", bookType: "csv" });
    return {
      blob: new Blob([bytes as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.csv`,
    };
  }

  if (target.id === "json") {
    return {
      blob: new Blob([encodeJson({ kind: "data", value: jsonData }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.json`,
    };
  }

  if (target.id === "html") {
    const html = jsonToHtml({ kind: "data", value: jsonData });
    return {
      blob: new Blob([encodeText(html) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.html`,
    };
  }

  if (target.id === "md") {
    const md = jsonToMarkdown({ kind: "data", value: jsonData });
    return {
      blob: new Blob([encodeText(md) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.md`,
    };
  }

  if (target.id === "txt") {
    const md = jsonToMarkdown({ kind: "data", value: jsonData });
    return {
      blob: new Blob([encodeText(md) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.txt`,
    };
  }

  throw new Error(`Cannot convert XLSX to ${target.label}`);
}

async function convertJson(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { encodeCsv, encodeText, encodeJson } = await import("./encoders/serializers");
  const { jsonToCsv, jsonToHtml, jsonToMarkdown } = await import("./bridges/allBridges");

  const jsonText = await file.text();
  const data = JSON.parse(jsonText);
  const dataIR = { kind: "data", value: data };

  if (target.id === "csv") {
    const table = jsonToCsv(dataIR);
    if (table) {
      return {
        blob: new Blob([encodeCsv(table) as unknown as ArrayBuffer], { type: target.mime }),
        filename: `${file.name.replace(/\.[^/.]+$/, "")}.csv`,
      };
    }
  }

  if (target.id === "html") {
    const html = jsonToHtml(dataIR);
    return {
      blob: new Blob([encodeText(html) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.html`,
    };
  }

  if (target.id === "md") {
    const md = jsonToMarkdown(dataIR);
    return {
      blob: new Blob([encodeText(md) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.md`,
    };
  }

  if (target.id === "txt") {
    const md = jsonToMarkdown(dataIR);
    return {
      blob: new Blob([encodeText(md) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.txt`,
    };
  }

  if (target.id === "xml") {
    const { jsonToXml } = await import("./bridges/dataBridges");
    const xml = jsonToXml(data);
    return {
      blob: new Blob([encodeText({ kind: "text", content: xml }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.xml`,
    };
  }

  if (target.id === "yaml" || target.id === "yml") {
    const { jsonToYaml } = await import("./bridges/dataBridges");
    const yaml = jsonToYaml(data);
    return {
      blob: new Blob([encodeText({ kind: "text", content: yaml }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.${target.id}`,
    };
  }

  if (target.id === "toml") {
    const { jsonToToml } = await import("./bridges/dataBridges");
    const toml = jsonToToml(data);
    return {
      blob: new Blob([encodeText({ kind: "text", content: toml }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.toml`,
    };
  }

  throw new Error(`Cannot convert JSON to ${target.label}`);
}

async function convertEpub(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { decodeEpub } = await import("./decoders/epub");
  const { encodeText } = await import("./encoders/serializers");

  const html = await decodeEpub(file);

  if (target.id === "html") {
    return {
      blob: new Blob([encodeText(html) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.html`,
    };
  }

  if (target.id === "md") {
    const md = html.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return {
      blob: new Blob([encodeText({ kind: "text", content: md }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.md`,
    };
  }

  if (target.id === "txt") {
    const text = html.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return {
      blob: new Blob([encodeText({ kind: "text", content: text }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.txt`,
    };
  }

  throw new Error(`Cannot convert EPUB to ${target.label}`);
}

async function convertXml(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { xmlToJson, jsonToYaml, jsonToToml } = await import("./bridges/dataBridges");
  const { encodeText, encodeJson } = await import("./encoders/serializers");

  const xmlText = await file.text();
  const data = xmlToJson(xmlText);

  if (target.id === "json") {
    return {
      blob: new Blob([encodeJson({ kind: "data", value: data }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.json`,
    };
  }

  if (target.id === "yaml" || target.id === "yml") {
    const yaml = jsonToYaml(data);
    return {
      blob: new Blob([encodeText({ kind: "text", content: yaml }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.${target.id}`,
    };
  }

  if (target.id === "toml") {
    const toml = jsonToToml(data);
    return {
      blob: new Blob([encodeText({ kind: "text", content: toml }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.toml`,
    };
  }

  // Fallback: convert to JSON internally first and then convert using convertJson
  const dummyFile = new File([JSON.stringify(data)], `${file.name.replace(/\.[^/.]+$/, "")}.json`, { type: "application/json" });
  return await convertJson(dummyFile, target);
}

async function convertYaml(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { yamlToJson, jsonToXml, jsonToToml } = await import("./bridges/dataBridges");
  const { encodeText, encodeJson } = await import("./encoders/serializers");

  const yamlText = await file.text();
  const data = yamlToJson(yamlText);

  if (target.id === "json") {
    return {
      blob: new Blob([encodeJson({ kind: "data", value: data }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.json`,
    };
  }

  if (target.id === "xml") {
    const xml = jsonToXml(data);
    return {
      blob: new Blob([encodeText({ kind: "text", content: xml }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.xml`,
    };
  }

  if (target.id === "toml") {
    const toml = jsonToToml(data);
    return {
      blob: new Blob([encodeText({ kind: "text", content: toml }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.toml`,
    };
  }

  const dummyFile = new File([JSON.stringify(data)], `${file.name.replace(/\.[^/.]+$/, "")}.json`, { type: "application/json" });
  return await convertJson(dummyFile, target);
}

async function convertToml(file: File, target: FormatSpec): Promise<ConvertResult> {
  const { tomlToJson, jsonToXml, jsonToYaml } = await import("./bridges/dataBridges");
  const { encodeText, encodeJson } = await import("./encoders/serializers");

  const tomlText = await file.text();
  const data = tomlToJson(tomlText);

  if (target.id === "json") {
    return {
      blob: new Blob([encodeJson({ kind: "data", value: data }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.json`,
    };
  }

  if (target.id === "xml") {
    const xml = jsonToXml(data);
    return {
      blob: new Blob([encodeText({ kind: "text", content: xml }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.xml`,
    };
  }

  if (target.id === "yaml" || target.id === "yml") {
    const yaml = jsonToYaml(data);
    return {
      blob: new Blob([encodeText({ kind: "text", content: yaml }) as unknown as ArrayBuffer], { type: target.mime }),
      filename: `${file.name.replace(/\.[^/.]+$/, "")}.${target.id}`,
    };
  }

  const dummyFile = new File([JSON.stringify(data)], `${file.name.replace(/\.[^/.]+$/, "")}.json`, { type: "application/json" });
  return await convertJson(dummyFile, target);
}
