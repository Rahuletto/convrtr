import type {
  ConversionHandler,
  ConversionEdge,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { stripExtension, stripHtmlTags } from "@/lib/convert/dataConvert";

const OFFICE_IDS = ["docx", "pptx", "xlsx", "odt", "odp", "ods"];

const edges: ConversionEdge[] = OFFICE_IDS.map((id) => ({
  from: id,
  to: "html",
  cost: 1.2, // Slightly higher than built-in because it uses a worker
  handlerId: "office-envelope",
  lossless: true,
}));

export const officeEnvelopeHandler: ConversionHandler = {
  id: "office-envelope",
  label: "Office Envelope",
  edges,

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    const { convertOfficeToHtml } = await import("@/lib/convert/officeHtmlWorkerClient");

    const base = stripExtension(input.file.name);
    let htmlContent: string;
    try {
      htmlContent = await convertOfficeToHtml(input.file, input.source);
    } catch (err) {
      console.error("[office-envelope] conversion failed:", err);
      throw err;
    }

    if (input.target.id === "html") {
      if (!htmlContent) throw new Error("office conversion produced empty content");
      return {
        blob: new Blob([htmlContent], { type: "text/html" }),
        filename: `${base}.html`,
        format: lookupFormat("html")!,
      };
    }

    if (input.target.id === "txt") {
      const text = stripHtmlTags(htmlContent);
      if (!text) throw new Error("office conversion produced empty text");
      return {
        blob: new Blob([text], { type: "text/plain" }),
        filename: `${base}.txt`,
        format: lookupFormat("txt")!,
      };
    }

    throw new Error(
      `office-envelope: unsupported target ${input.target.id} (route through builtin-document)`,
    );
  },
};

export default officeEnvelopeHandler;
