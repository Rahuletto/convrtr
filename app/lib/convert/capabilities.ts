
import type { FormatSpec, Matter } from "@/lib/convert/formats";
import { getGraph } from "@/lib/convert/core/registry";

export function targetsFor(source: FormatSpec): FormatSpec[] {
  const graph = getGraph();
  return graph.reachableTargets(source.id);
}

export function targetMatters(sources: FormatSpec[]): Matter[] {
  const graph = getGraph();
  const kinds = new Set<Matter>();

  for (const source of sources) {
    const targets = graph.reachableTargets(source.id);
    for (const target of targets) {
      kinds.add(target.kind);
    }
  }

  return Array.from(kinds);
}
