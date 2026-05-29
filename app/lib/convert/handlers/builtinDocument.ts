import type {
  ConversionHandler,
  ConversionEdge,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { stripExtension, stripHtmlTags, stripMarkdownSyntax } from "@/lib/convert/dataConvert";

const edges: ConversionEdge[] = [
  { from: "html", to: "md", cost: 1.0, handlerId: "builtin-document", lossless: false },
  { from: "html", to: "txt", cost: 1.0, handlerId: "builtin-document", lossless: false },
  { from: "html", to: "pdf", cost: 2.0, handlerId: "builtin-document", lossless: false },
  { from: "md", to: "html", cost: 1.0, handlerId: "builtin-document", lossless: false },
  { from: "md", to: "txt", cost: 1.0, handlerId: "builtin-document", lossless: false },
  { from: "md", to: "pdf", cost: 2.0, handlerId: "builtin-document", lossless: false },
  { from: "txt", to: "html", cost: 1.0, handlerId: "builtin-document", lossless: false },
  { from: "txt", to: "md", cost: 1.0, handlerId: "builtin-document", lossless: true },
  { from: "txt", to: "pdf", cost: 2.0, handlerId: "builtin-document", lossless: false },
];

export const builtinDocumentHandler: ConversionHandler = {
  id: "builtin-document",
  label: "Built-in Document",
  edges,

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    const { source, target } = input;
    const base = stripExtension(input.file.name);

    if (source.id === "html" && target.id === "md") {
      const { htmlToMarkdown } = await import("@/lib/convert/encoders/html");
      const htmlContent = await input.file.text();
      const md = await htmlToMarkdown(htmlContent);
      return makeOutput(md, `${base}.md`, target);
    }

    if (source.id === "html" && target.id === "txt") {
      const htmlContent = await input.file.text();
      const text = stripHtmlTags(htmlContent);
      return makeOutput(text, `${base}.txt`, target);
    }

    if (source.id === "md" && target.id === "html") {
      const { markdownToHtml } = await import("@/lib/convert/encoders/html");
      const mdContent = await input.file.text();
      const html = await markdownToHtml(mdContent);
      return makeOutput(html, `${base}.html`, target);
    }

    if (source.id === "md" && target.id === "txt") {
      const mdContent = await input.file.text();
      const text = stripMarkdownSyntax(mdContent);
      return makeOutput(text, `${base}.txt`, target);
    }

    if (source.id === "txt" && target.id === "html") {
      const { textToHtml } = await import("@/lib/convert/encoders/html");
      const text = await input.file.text();
      const html = await textToHtml(text);
      return makeOutput(html, `${base}.html`, target);
    }

    if (source.id === "txt" && target.id === "md") {
      const text = await input.file.text();
      const md = text.replace(/\n/g, "  \n");
      return makeOutput(md, `${base}.md`, target);
    }

    if (target.id === "pdf") {
      const content = await input.file.text();
      const { htmlToPdf } = await import("@/lib/convert/encoders/pdf");
      let htmlContent: string;
      if (source.id === "html") {
        htmlContent = content;
      } else if (source.id === "md") {
        const { markdownToHtml } = await import("@/lib/convert/encoders/html");
        htmlContent = await markdownToHtml(content);
      } else {
        const { textToHtml } = await import("@/lib/convert/encoders/html");
        htmlContent = await textToHtml(content);
      }
      const pdfBytes = await htmlToPdf(htmlContent);
      return {
        blob: new Blob([pdfBytes], { type: "application/pdf" }),
        filename: `${base}.pdf`,
        format: lookupFormat("pdf")!,
      };
    }

    throw new Error(`builtin-document: unsupported conversion ${source.id} -> ${target.id}`);
  },
};

function makeOutput(content: string, filename: string, target: { mime: string }): HandlerOutput {
  const bytes = new TextEncoder().encode(content);
  return {
    blob: new Blob([bytes], { type: target.mime }),
    filename,
    format: lookupFormat(target.mime) ?? {
      id: filename.split(".").pop() ?? "",
      label: "",
      aliases: [],
      kind: "text",
      mime: target.mime,
      lossless: false,
    },
  };
}

export default builtinDocumentHandler;
