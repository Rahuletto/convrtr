/**
 * Conversion router.
 *
 * Given (sourceFormat, targetFormat), produce a Blob + filename. The router
 * picks one of these chains:
 *
 *   1. pass-through        : same format → return original bytes
 *   2. raster→raster       : decode image → encode image
 *   3. raster→tabular/text : decode image → bridge to CSV/JSON/ASCII/HTML/SVG
 *   4. vector→raster       : SVG source → rasterize → encode image
 *   5. audio→audio         : decode audio → encode audio (ffmpeg.wasm)
 *   6. video→video         : decode video → encode video (ffmpeg.wasm)
 *   7. video→audio         : extract audio track (ffmpeg.wasm)
 *   8. video→image         : extract frame (ffmpeg.wasm)
 *   9. docx→html/md/txt/json
 *  10. html/md/txt→pdf
 *  11. csv/xlsx/json↔tabular
 *  12. epub→html/md/txt
 *  13. unsupported        : throw a clear error
 */

import type { FormatSpec } from "@/lib/convert/formats";
import { decodeImage, rasterizeVector } from "@/lib/convert/decoders/image";
import { encodeImage } from "@/lib/convert/encoders/image";
import {
  decodePdfPages,
  extractPdfText,
  extractPdfStructured,
} from "@/lib/convert/decoders/pdf";
import {
  rasterToCsvRows,
  rasterToJson,
  rasterToAsciiText,
  rasterToHtml,
  rasterToSvg,
} from "@/lib/convert/bridges/imageBridges";
import {
  stitchPagesVertical,
  pdfTextToMarkdown,
  pdfTextToHtml,
} from "@/lib/convert/bridges/pdfBridges";
import {
  encodeCsv,
  encodeText,
  encodeJson,
} from "@/lib/convert/encoders/serializers";
import { decodeAudio } from "@/lib/convert/decoders/audio";
import { encodeAudio } from "@/lib/convert/encoders/audio";
import { decodeVideoToAudio, decodeVideoToFrame } from "@/lib/convert/decoders/video";
import { encodeVideo } from "@/lib/convert/encoders/video";
import { decodeDocx } from "@/lib/convert/decoders/docx";
import { htmlToMarkdown, markdownToHtml, textToHtml } from "@/lib/convert/encoders/html";
import { encodeXlsxFromTabular } from "@/lib/convert/encoders/tabular";
import { decodeEpub } from "@/lib/convert/decoders/epub";
import {
  videoFrameToJson,
  docxHtmlToMarkdown,
  docxHtmlToText,
  docxHtmlToJson,
  htmlToJson,
  markdownToJson,
  textToHtmlDocument,
  textToJson,
  csvToJson,
  jsonToCsv,
  jsonToHtml,
  jsonToMarkdown,
} from "@/lib/convert/bridges/allBridges";

export interface ConvertResult {
  blob: Blob;
  filename: string;
}

function baseName(name: string): string {
  return name.replace(/\.[^/.]+$/, "");
}

function outName(originalName: string, ext: string): string {
  return `${baseName(originalName)}.${ext}`;
}

function bytesToBlob(bytes: Uint8Array, mime: string): Blob {
  return new Blob([bytes as unknown as ArrayBuffer], { type: mime });
}

export async function convertOne(
  file: File,
  source: FormatSpec,
  target: FormatSpec,
): Promise<ConvertResult> {
  // 1. Pass-through
  if (source.id === target.id) {
    const buf = await file.arrayBuffer();
    return {
      blob: new Blob([buf], { type: source.mime }),
      filename: outName(file.name, target.id),
    };
  }

  // 2. Image → Image (raster)
  if (source.kind === "image" && target.kind === "image") {
    const decoded = await decodeImage(file, source);
    const raster = decoded.kind === "raster"
      ? decoded
      : await rasterizeVector(decoded);

    if (target.id === "svg") {
      const png = await encodeImage(raster, { ...target, id: "png" } as FormatSpec);
      const svg = rasterToSvg(raster, png.bytes);
      return {
        blob: bytesToBlob(encodeText(svg), target.mime),
        filename: outName(file.name, "svg"),
      };
    }
    const { bytes, mime } = await encodeImage(raster, target);
    return {
      blob: bytesToBlob(bytes, mime),
      filename: outName(file.name, target.id),
    };
  }

  // 3. Image → tabular/text bridges
  if (source.kind === "image") {
    const decoded = await decodeImage(file, source);
    const raster = decoded.kind === "raster"
      ? decoded
      : await rasterizeVector(decoded);

    if (target.id === "csv") {
      const table = rasterToCsvRows(raster);
      return {
        blob: bytesToBlob(encodeCsv(table), target.mime),
        filename: outName(file.name, "csv"),
      };
    }
    if (target.id === "json") {
      const data = rasterToJson(raster);
      return {
        blob: bytesToBlob(encodeJson(data), target.mime),
        filename: outName(file.name, "json"),
      };
    }
    if (target.id === "txt") {
      const text = rasterToAsciiText(raster);
      return {
        blob: bytesToBlob(encodeText(text), target.mime),
        filename: outName(file.name, "txt"),
      };
    }
    if (target.id === "md") {
      const ascii = rasterToAsciiText(raster);
      const md = `# ${baseName(file.name)}\n\nOriginal: ${raster.width}×${raster.height} px\n\n\`\`\`\n${ascii.content}\n\`\`\`\n`;
      return {
        blob: bytesToBlob(encodeText({ kind: "text", content: md }), target.mime),
        filename: outName(file.name, "md"),
      };
    }
    if (target.id === "html") {
      const { bytes: png } = await encodeImage(raster, { ...target, id: "png" } as FormatSpec);
      const html = rasterToHtml(raster, png, file.name);
      return {
        blob: bytesToBlob(encodeText(html), target.mime),
        filename: outName(file.name, "html"),
      };
    }
  }

  // 4. PDF → image / text / md / html / json
  if (source.id === "pdf") {
    if (target.kind === "image" && target.id !== "svg") {
      const pages = await decodePdfPages(file, 2);
      const stitched = stitchPagesVertical(pages);
      const { bytes, mime } = await encodeImage(stitched, target);
      return {
        blob: bytesToBlob(bytes, mime),
        filename: outName(file.name, target.id),
      };
    }
    if (target.id === "txt") {
      const text = await extractPdfText(file);
      return {
        blob: bytesToBlob(encodeText(text), target.mime),
        filename: outName(file.name, "txt"),
      };
    }
    if (target.id === "md") {
      const text = await extractPdfText(file);
      const md = pdfTextToMarkdown(text, baseName(file.name));
      return {
        blob: bytesToBlob(encodeText(md), target.mime),
        filename: outName(file.name, "md"),
      };
    }
    if (target.id === "html") {
      const text = await extractPdfText(file);
      const html = pdfTextToHtml(text, baseName(file.name));
      return {
        blob: bytesToBlob(encodeText(html), target.mime),
        filename: outName(file.name, "html"),
      };
    }
    if (target.id === "json") {
      const data = await extractPdfStructured(file);
      return {
        blob: bytesToBlob(encodeJson(data), target.mime),
        filename: outName(file.name, "json"),
      };
    }
  }

  // 5. Audio → audio
  if (source.kind === "audio" && target.kind === "audio") {
    const audioBytes = await decodeAudio(file);
    const encoded = await encodeAudio(audioBytes, target);
    return {
      blob: bytesToBlob(encoded.bytes, target.mime),
      filename: outName(file.name, target.id),
    };
  }

  // 6. Video → video / audio / image
  if (source.kind === "video") {
    if (target.kind === "video") {
      const videoBytes = await decodeVideoToAudio(file);
      const encoded = await encodeVideo(videoBytes, target);
      return {
        blob: bytesToBlob(encoded.bytes, target.mime),
        filename: outName(file.name, target.id),
      };
    }
    if (target.kind === "audio") {
      const audioBytes = await decodeVideoToAudio(file);
      const encoded = await encodeAudio(audioBytes, target);
      return {
        blob: bytesToBlob(encoded.bytes, target.mime),
        filename: outName(file.name, target.id),
      };
    }
    if (target.kind === "image") {
      const frame = await decodeVideoToFrame(file);
      const { bytes, mime } = await encodeImage(frame, target);
      return {
        blob: bytesToBlob(bytes, mime),
        filename: outName(file.name, target.id),
      };
    }
  }

  // 7. DOCX → html / md / txt / json
  if (source.id === "docx") {
    const html = await decodeDocx(file);
    
    if (target.id === "html") {
      return {
        blob: bytesToBlob(encodeText(html), target.mime),
        filename: outName(file.name, "html"),
      };
    }
    if (target.id === "md") {
      const md = await htmlToMarkdown(html.content);
      return {
        blob: bytesToBlob(encodeText({ kind: "text", content: md }), target.mime),
        filename: outName(file.name, "md"),
      };
    }
    if (target.id === "txt") {
      const text = html.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      return {
        blob: bytesToBlob(encodeText({ kind: "text", content: text }), target.mime),
        filename: outName(file.name, "txt"),
      };
    }
    if (target.id === "json") {
      const data = { kind: "data", value: { html: html.content } };
      return {
        blob: bytesToBlob(encodeJson(data), target.mime),
        filename: outName(file.name, "json"),
      };
    }
  }

  // 8. HTML → md / txt / json / pdf
  if (source.id === "html") {
    if (target.id === "md") {
      const md = await htmlToMarkdown(await file.text());
      return {
        blob: bytesToBlob(encodeText({ kind: "text", content: md }), target.mime),
        filename: outName(file.name, "md"),
      };
    }
    if (target.id === "txt") {
      const text = (await file.text()).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      return {
        blob: bytesToBlob(encodeText({ kind: "text", content: text }), target.mime),
        filename: outName(file.name, "txt"),
      };
    }
    if (target.id === "json") {
      const data = { kind: "data", value: { html: await file.text() } };
      return {
        blob: bytesToBlob(encodeJson(data), target.mime),
        filename: outName(file.name, "json"),
      };
    }
    if (target.id === "pdf") {
      const text = (await file.text()).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      return {
        blob: bytesToBlob(encodeText({ kind: "text", content: text }), target.mime),
        filename: outName(file.name, "txt"),
      };
    }
  }

  // 9. Markdown → html / txt / json / pdf
  if (source.id === "md") {
    if (target.id === "html") {
      const html = await markdownToHtml(await file.text());
      return {
        blob: bytesToBlob(encodeText({ kind: "text", content: html }), target.mime),
        filename: outName(file.name, "html"),
      };
    }
    if (target.id === "txt") {
      const md = await file.text();
      const text = md
        .replace(/[#*_~`]/g, "")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
        .replace(/\n\s*\n/g, "\n\n")
        .trim();
      return {
        blob: bytesToBlob(encodeText({ kind: "text", content: text }), target.mime),
        filename: outName(file.name, "txt"),
      };
    }
    if (target.id === "json") {
      const data = { kind: "data", value: { markdown: await file.text() } };
      return {
        blob: bytesToBlob(encodeJson(data), target.mime),
        filename: outName(file.name, "json"),
      };
    }
    if (target.id === "pdf") {
      const md = await file.text();
      const text = md
        .replace(/[#*_~`]/g, "")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
        .replace(/\n\s*\n/g, "\n\n")
        .trim();
      return {
        blob: bytesToBlob(encodeText({ kind: "text", content: text }), target.mime),
        filename: outName(file.name, "txt"),
      };
    }
  }

  // 10. TXT → md / html / json / pdf
  if (source.id === "txt") {
    const text = await file.text();
    
    if (target.id === "md") {
      const md = text.replace(/\n/g, "  \n");
      return {
        blob: bytesToBlob(encodeText({ kind: "text", content: md }), target.mime),
        filename: outName(file.name, "md"),
      };
    }
    if (target.id === "html") {
      const html = textToHtmlDocument(text);
      return {
        blob: bytesToBlob(encodeText(html), target.mime),
        filename: outName(file.name, "html"),
      };
    }
    if (target.id === "json") {
      const data = { kind: "data", value: { text } };
      return {
        blob: bytesToBlob(encodeJson(data), target.mime),
        filename: outName(file.name, "json"),
      };
    }
    if (target.id === "pdf") {
      return {
        blob: bytesToBlob(encodeText({ kind: "text", content: text }), target.mime),
        filename: outName(file.name, "txt"),
      };
    }
  }

  // 11. CSV → xlsx / json / html / md / txt
  if (source.id === "csv") {
    const text = await file.text();
    const rows = text.split("\r\n").map(line => line.split(","));
    const table = { kind: "tabular", rows } as const;
    
    if (target.id === "xlsx") {
      const bytes = await encodeXlsxFromTabular(table);
      return {
        blob: bytesToBlob(bytes, target.mime),
        filename: outName(file.name, "xlsx"),
      };
    }
    if (target.id === "json") {
      const data = csvToJson(table);
      if (data) {
        return {
          blob: bytesToBlob(encodeJson(data), target.mime),
          filename: outName(file.name, "json"),
        };
      }
    }
    if (target.id === "html") {
      const data = csvToJson(table);
      if (data) {
        const html = jsonToHtml(data);
        return {
          blob: bytesToBlob(encodeText(html), target.mime),
          filename: outName(file.name, "html"),
        };
      }
    }
    if (target.id === "md") {
      const data = csvToJson(table);
      if (data) {
        const md = jsonToMarkdown(data);
        return {
          blob: bytesToBlob(encodeText(md), target.mime),
          filename: outName(file.name, "md"),
        };
      }
    }
    if (target.id === "txt") {
      const md = jsonToMarkdown(csvToJson(table)!);
      return {
        blob: bytesToBlob(encodeText(md), target.mime),
        filename: outName(file.name, "txt"),
      };
    }
  }

  // 12. XLSX → csv / json / html / md / txt
  if (source.id === "xlsx") {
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
        blob: bytesToBlob(bytes, target.mime),
        filename: outName(file.name, "csv"),
      };
    }
    if (target.id === "json") {
      return {
        blob: bytesToBlob(encodeJson({ kind: "data", value: jsonData }), target.mime),
        filename: outName(file.name, "json"),
      };
    }
    if (target.id === "html") {
      const html = jsonToHtml({ kind: "data", value: jsonData });
      return {
        blob: bytesToBlob(encodeText(html), target.mime),
        filename: outName(file.name, "html"),
      };
    }
    if (target.id === "md") {
      const md = jsonToMarkdown({ kind: "data", value: jsonData });
      return {
        blob: bytesToBlob(encodeText(md), target.mime),
        filename: outName(file.name, "md"),
      };
    }
    if (target.id === "txt") {
      const md = jsonToMarkdown({ kind: "data", value: jsonData });
      return {
        blob: bytesToBlob(encodeText(md), target.mime),
        filename: outName(file.name, "txt"),
      };
    }
  }

  // 13. JSON → csv / html / md / txt
  if (source.id === "json") {
    const jsonText = await file.text();
    const data = JSON.parse(jsonText);
    const dataIR = { kind: "data", value: data };
    
    if (target.id === "csv") {
      const table = jsonToCsv(dataIR);
      if (table) {
        return {
          blob: bytesToBlob(encodeCsv(table), target.mime),
          filename: outName(file.name, "csv"),
        };
      }
    }
    if (target.id === "html") {
      const html = jsonToHtml(dataIR);
      return {
        blob: bytesToBlob(encodeText(html), target.mime),
        filename: outName(file.name, "html"),
      };
    }
    if (target.id === "md") {
      const md = jsonToMarkdown(dataIR);
      return {
        blob: bytesToBlob(encodeText(md), target.mime),
        filename: outName(file.name, "md"),
      };
    }
    if (target.id === "txt") {
      const md = jsonToMarkdown(dataIR);
      return {
        blob: bytesToBlob(encodeText(md), target.mime),
        filename: outName(file.name, "txt"),
      };
    }
  }

  // 14. EPUB → html / md / txt
  if (source.id === "epub") {
    const html = await decodeEpub(file);
    
    if (target.id === "html") {
      return {
        blob: bytesToBlob(encodeText(html), target.mime),
        filename: outName(file.name, "html"),
      };
    }
    if (target.id === "md") {
      const md = html.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      return {
        blob: bytesToBlob(encodeText({ kind: "text", content: md }), target.mime),
        filename: outName(file.name, "md"),
      };
    }
    if (target.id === "txt") {
      const text = html.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      return {
        blob: bytesToBlob(encodeText({ kind: "text", content: text }), target.mime),
        filename: outName(file.name, "txt"),
      };
    }
  }

  throw new Error(
    `No conversion path yet from ${source.label} to ${target.label}. ` +
    `(Engine path: ${source.kind}→${target.kind})`,
  );
}
