import type {
  ConversionHandler,
  ConversionEdge,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { stripExtension } from "@/lib/convert/dataConvert";

const PANDOC_FROM = [
  "md", "html", "docx", "odt", "epub", "rst", "latex", "tex",
  "asciidoc", "adoc", "org", "fb2", "ipynb", "csv", "tsv",
  "json", "xml", "textile", "mediawiki", "dokuwiki", "jira",
];

const PANDOC_TO = [
  "html", "md", "docx", "odt", "epub", "rtf", "txt", "pptx",
  "latex", "tex", "rst", "asciidoc", "adoc", "org", "mediawiki",
];

const edges: ConversionEdge[] = [];
for (const from of PANDOC_FROM) {
  for (const to of PANDOC_TO) {
    if (from === to) continue;
    const fromFmt = from === "md" ? "markdown" : from === "txt" ? "plain" : from;
    const toFmt = to === "md" ? "markdown" : to === "txt" ? "plain" : to;
    if (fromFmt === toFmt) continue;
    edges.push({ from, to, cost: 2.0, handlerId: "pandoc", lossless: false });
  }
}

let pandocReady: Promise<void> | null = null;

async function ensurePandoc() {
  if (pandocReady) return pandocReady;
  pandocReady = (async () => {
    // Load and cache the WASM module once. Do not call legacy `pandoc()`
    // here: it expects CLI args and will throw if called with no parameters.
    await import("pandoc-wasm");
  })();
  return pandocReady;
}

function extToPandocFormat(id: string): string {
  if (id === "md") return "markdown";
  if (id === "txt") return "plain";
  if (id === "adoc") return "asciidoc";
  if (id === "html") return "html";
  if (id === "tex") return "latex";
  if (id === "epub") return "epub";
  if (id === "pptx") return "pptx";
  if (id === "docx") return "docx";
  if (id === "odt") return "odt";
  if (id === "rtf") return "rtf";
  if (id === "rst") return "rst";
  if (id === "org") return "org";
  if (id === "mediawiki") return "mediawiki";
  return id;
}

export const pandocHandler: ConversionHandler = {
  id: "pandoc",
  label: "Pandoc",
  edges,

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    const { convert } = await import("pandoc-wasm");
    await ensurePandoc();

    const fromFormat = extToPandocFormat(input.source.id);
    const toFormat = extToPandocFormat(input.target.id);
    const base = stripExtension(input.file.name);
    const outputExt = input.target.id;
    const outputName = `${base}.${outputExt}`;

    const options: Record<string, unknown> = {
      from: fromFormat,
      to: toFormat,
    };

    // Binary container formats (e.g. EPUB/DOCX/ODT) must be passed as files,
    // not UTF-8 stdin text.
    const isBinaryInput =
      input.source.id === "epub" ||
      input.source.id === "docx" ||
      input.source.id === "odt";

    let blob: Blob;

    if (isBinaryInput) {
      options["output-file"] = outputName;
      options["input-files"] = [input.file.name];
      const result = await convert(options, null, { [input.file.name]: input.file });
      const outFile = (result as { files?: Record<string, string | Blob> }).files?.[outputName];
      if (typeof outFile === "string") {
        blob = new Blob([outFile], { type: input.target.mime });
      } else if (outFile instanceof Blob) {
        blob = outFile;
      } else {
        const stdout = (result as { stdout?: unknown }).stdout;
        if (typeof stdout === "string" && stdout.length > 0) {
          blob = new Blob([stdout], { type: input.target.mime });
        } else {
          throw new Error(`Pandoc did not produce expected output file: ${outputName}`);
        }
      }
    } else {
      const text = await input.file.text();
      const result = await convert(options, text, {});
      const stdout = (result as { stdout?: unknown }).stdout;
      if (typeof stdout !== "string") {
        throw new Error("Pandoc returned non-text stdout for text conversion");
      }
      blob = new Blob([stdout], { type: input.target.mime });
    }


    return {
      blob,
      filename: `${base}.${outputExt}`,
      format: lookupFormat(outputExt) ?? input.target,
    };
  },
};

export default pandocHandler;
