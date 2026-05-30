import type {
  ConversionHandler,
  ConversionEdge,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { stripExtension } from "@/lib/convert/dataConvert";
import { encodeText, encodeJson } from "@/lib/convert/encoders/serializers";
import { mapProgressRange } from "@/lib/convert/progress";

const PDF_IMAGE_TARGETS = ["png", "jpg", "webp", "avif"];

const edges: ConversionEdge[] = [
  ...PDF_IMAGE_TARGETS.map((to) => ({
    from: "pdf",
    to,
    cost: 2.0,
    handlerId: "builtin-pdf",
    lossless: false,
  })),
  { from: "pdf", to: "txt", cost: 1.5, handlerId: "builtin-pdf", lossless: true },
  { from: "pdf", to: "md", cost: 1.5, handlerId: "builtin-pdf", lossless: true },
  { from: "pdf", to: "html", cost: 1.5, handlerId: "builtin-pdf", lossless: true },
  { from: "pdf", to: "json", cost: 1.5, handlerId: "builtin-pdf", lossless: true },
];

export const builtinPdfHandler: ConversionHandler = {
  id: "builtin-pdf",
  label: "Built-in PDF",
  edges,

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    const { target, onProgress } = input;
    const base = stripExtension(input.file.name);

    if (target.kind === "image" && target.id !== "svg") {
      const { decodePdfPages } = await import("@/lib/convert/decoders/pdf");
      const { encodeImage } = await import("@/lib/convert/encoders/image");
      const { stitchPagesVertical } = await import("@/lib/convert/bridges/pdfBridges");

      const pages = await decodePdfPages(
        input.file,
        2,
        mapProgressRange(onProgress, { start: 0, end: 1 }),
      );
      const stitched = stitchPagesVertical(pages);
      const { bytes, mime } = await encodeImage(stitched, target);

      return {
        blob: new Blob([bytes as unknown as ArrayBuffer], { type: mime }),
        filename: `${base}.${target.id}`,
        format: lookupFormat(target.id) ?? target,
      };
    }

    if (target.id === "txt") {
      const { extractPdfText } = await import("@/lib/convert/decoders/pdf");
      const text = await extractPdfText(input.file, onProgress);
      return {
        blob: new Blob([encodeText(text)], { type: target.mime }),
        filename: `${base}.txt`,
        format: lookupFormat("txt")!,
      };
    }

    if (target.id === "md") {
      const { extractPdfText } = await import("@/lib/convert/decoders/pdf");
      const { pdfTextToMarkdown } = await import("@/lib/convert/bridges/pdfBridges");
      const text = await extractPdfText(input.file, onProgress);
      const md = pdfTextToMarkdown(text, base);
      return {
        blob: new Blob([encodeText(md)], { type: target.mime }),
        filename: `${base}.md`,
        format: lookupFormat("md")!,
      };
    }

    if (target.id === "html") {
      const { extractPdfText } = await import("@/lib/convert/decoders/pdf");
      const { pdfTextToHtml } = await import("@/lib/convert/bridges/pdfBridges");
      const text = await extractPdfText(input.file, onProgress);
      const html = pdfTextToHtml(text, base);
      return {
        blob: new Blob([encodeText(html)], { type: target.mime }),
        filename: `${base}.html`,
        format: lookupFormat("html")!,
      };
    }

    if (target.id === "json") {
      const { extractPdfStructured } = await import("@/lib/convert/decoders/pdf");
      const data = await extractPdfStructured(input.file, onProgress);
      return {
        blob: new Blob([encodeJson(data)], { type: target.mime }),
        filename: `${base}.json`,
        format: lookupFormat("json")!,
      };
    }

    throw new Error(`builtin-pdf: unsupported target ${target.id}`);
  },
};

export default builtinPdfHandler;
