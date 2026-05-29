import type {
  ConversionHandler,
  ConversionEdge,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { convertData } from "@/lib/convert/dataConvert";

const DATA_IDS = ["json", "har", "xml", "yaml", "yml", "toml", "csv", "xlsx"];
const DATA_TARGETS = ["json", "csv", "html", "md", "txt", "xml", "yaml", "yml", "toml", "xlsx"];

function buildEdges(): ConversionEdge[] {
  const edges: ConversionEdge[] = [];
  for (const from of DATA_IDS) {
    for (const to of DATA_TARGETS) {
      if (from === to) continue;
      if (from === "yaml" && to === "yml") continue;
      if (from === "yml" && to === "yaml") continue;
      edges.push({
        from,
        to,
        cost: 1.0,
        handlerId: "builtin-data",
        lossless: true,
      });
    }
  }
  return edges;
}

export const builtinDataHandler: ConversionHandler = {
  id: "builtin-data",
  label: "Built-in Data",
  edges: buildEdges(),

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    const result = await convertData(input.file, input.source, input.target);
    const format = lookupFormat(input.target.id) ?? input.target;
    return {
      blob: result.blob,
      filename: result.filename,
      format,
    };
  },
};

export default builtinDataHandler;
