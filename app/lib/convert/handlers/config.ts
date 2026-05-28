import type {
  ConversionHandler,
  ConversionEdge,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { stripExtension } from "@/lib/convert/dataConvert";

const CONFIG_IDS = ["json", "yaml", "yml", "toml", "ini", "json5", "jsonc"];

const edges: ConversionEdge[] = [];
for (const from of CONFIG_IDS) {
  for (const to of CONFIG_IDS) {
    if (from === to) continue;
    if (from === "yaml" && to === "yml") continue;
    if (from === "yml" && to === "yaml") continue;
    edges.push({ from, to, cost: 0.8, handlerId: "config", lossless: true });
  }
}

async function parseConfig(file: File, formatId: string): Promise<unknown> {
  const text = await file.text();
  const ext = formatId === "yml" ? "yaml" : formatId;
  const confbox = await import("confbox");

  if (ext === "json") return confbox.parseJSON(text);
  if (ext === "json5") return confbox.parseJSON5(text);
  if (ext === "jsonc") return confbox.parseJSONC(text);
  if (ext === "yaml") return confbox.parseYAML(text);
  if (ext === "toml") return confbox.parseTOML(text);
  if (ext === "ini") return confbox.parseINI(text);
  throw new Error(`Unknown config format: ${formatId}`);
}

async function stringifyConfig(data: unknown, formatId: string): Promise<string> {
  const ext = formatId === "yml" ? "yaml" : formatId;
  const confbox = await import("confbox");

  if (ext === "json") return confbox.stringifyJSON(data);
  if (ext === "json5") return confbox.stringifyJSON5(data);
  if (ext === "jsonc") return confbox.stringifyJSONC(data);
  if (ext === "yaml") return confbox.stringifyYAML(data);
  if (ext === "toml") return confbox.stringifyTOML(data);
  if (ext === "ini") return confbox.stringifyINI(data);
  throw new Error(`Unknown config format: ${formatId}`);
}

export const configHandler: ConversionHandler = {
  id: "config",
  label: "Config",
  edges,

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    const data = await parseConfig(input.file, input.source.id);
    const output = await stringifyConfig(data, input.target.id);
    const base = stripExtension(input.file.name);
    const ext = input.target.id === "yml" ? "yml" : input.target.id;
    return {
      blob: new Blob([output], { type: input.target.mime }),
      filename: `${base}.${ext}`,
      format: lookupFormat(input.target.id) ?? input.target,
    };
  },
};

export default configHandler;
