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
    const { pandoc } = await import("pandoc-wasm");
    await pandoc();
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

    const text = await input.file.text();
    const fromFormat = extToPandocFormat(input.source.id);
    const toFormat = extToPandocFormat(input.target.id);

    const result = await convert(text, {
      from: fromFormat,
      to: toFormat,
    });

    const base = stripExtension(input.file.name);
    const outputExt = input.target.id;

    return {
      blob: new Blob([result], { type: input.target.mime }),
      filename: `${base}.${outputExt}`,
      format: lookupFormat(outputExt) ?? input.target,
    };
  },
};

export default pandocHandler;
