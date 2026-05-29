import type { FormatSpec } from "./formats";
import { stripExtension } from "./dataConvert";
import type { ConvertOptions, ConvertProgressFn } from "./core/types";
import { getGraph } from "./core/registry";
import { executeRoute } from "./core/execute";

export type { ConvertOptions, ConvertProgressFn };

export interface ConvertResult {
  blob: Blob;
  filename: string;
}

export async function convertOne(
  file: File,
  source: FormatSpec,
  target: FormatSpec,
  options?: ConvertOptions,
  onProgress?: ConvertProgressFn,
): Promise<ConvertResult> {
  onProgress?.(0.02);

  if (source.id === target.id) {
    const buf = await file.arrayBuffer();
    onProgress?.(1);
    return {
      blob: new Blob([buf], { type: source.mime }),
      filename: `${stripExtension(file.name)}.${target.id}`,
    };
  }

  const graph = getGraph();
  const route = graph.bestRoute(source.id, target.id);

  console.log("[convertOne]", source.id, "->", target.id, "route:", route);

  if (route) {
    const output = await executeRoute(file, route, source, target, options, onProgress);
    return {
      blob: output.blob,
      filename: output.filename,
    };
  }

  throw new Error(`No conversion route found from ${source.id} to ${target.id}`);
}
