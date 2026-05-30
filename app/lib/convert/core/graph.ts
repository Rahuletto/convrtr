import type { ConversionEdge, ConversionRoute, FormatId, HandlerId } from "./types";
import { lookupFormat, type FormatSpec } from "@/lib/convert/formats";

interface AdjacencyEntry {
  edge: ConversionEdge;
  target: FormatId;
}

export class ConversionGraph {
  private adj = new Map<FormatId, AdjacencyEntry[]>();

  private handlerIds = new Set<HandlerId>();

  private allEdges: ConversionEdge[] = [];

  private reachableCache = new Map<FormatId, FormatSpec[]>();

  private routeCache = new Map<string, ConversionRoute | null>();

  addHandler(handlerId: HandlerId, edges: readonly ConversionEdge[]): void {
    this.handlerIds.add(handlerId);

    for (const edge of edges) {
      if (edge.handlerId !== handlerId) {
        console.warn(
          `Graph: edge handlerId "${edge.handlerId}" does not match registering handler "${handlerId}"`,
        );
      }

      const list = this.adj.get(edge.from) ?? [];
      list.push({ edge, target: edge.to });
      this.adj.set(edge.from, list);

      this.allEdges.push(edge);
    }

    this.reachableCache.clear();
    this.routeCache.clear();
  }

  private isBridgeEdge(fromId: FormatId, toId: FormatId): boolean {
    const fromSpec = lookupFormat(fromId);
    const toSpec = lookupFormat(toId);
    const isMedia = (kind: string) =>
      kind === "image" || kind === "audio" || kind === "video";
    return !!(
      fromSpec &&
      toSpec &&
      isMedia(fromSpec.kind) &&
      !isMedia(toSpec.kind)
    );
  }

  reachableFormatIds(sourceId: FormatId): FormatId[] {
    const visited = new Set<FormatId>();
    const queue: FormatId[] = [sourceId];
    visited.add(sourceId);

    while (queue.length > 0) {
      const current = queue.shift()!;
      const neighbors = this.adj.get(current) ?? [];
      for (const { target } of neighbors) {
        if (!visited.has(target)) {
          visited.add(target);

          if (!this.isBridgeEdge(current, target)) {
            queue.push(target);
          }
        }
      }
    }

    visited.delete(sourceId);
    return Array.from(visited);
  }

  reachableTargets(sourceId: FormatId): FormatSpec[] {
    const cached = this.reachableCache.get(sourceId);
    if (cached) return cached;

    const ids = this.reachableFormatIds(sourceId);
    const specs: FormatSpec[] = [];
    const seen = new Set<string>();
    for (const id of ids) {
      const spec = lookupFormat(id);
      if (spec && !seen.has(spec.id)) {
        seen.add(spec.id);
        specs.push(spec);
      }
    }

    this.reachableCache.set(sourceId, specs);
    return specs;
  }

  canConvert(sourceId: FormatId, targetId: FormatId): boolean {
    if (sourceId === targetId) return true;
    const reachable = this.reachableFormatIds(sourceId);
    return reachable.includes(targetId);
  }

  bestRoute(sourceId: FormatId, targetId: FormatId): ConversionRoute | null {
    if (sourceId === targetId) {
      return { edges: [], totalCost: 0 };
    }

    const cacheKey = `${sourceId}->${targetId}`;
    const cached = this.routeCache.get(cacheKey);
    if (cached !== undefined) return cached;

    const route = this.dijkstra(sourceId, targetId);
    this.routeCache.set(cacheKey, route);
    return route;
  }

  cheapestTarget(
    sourceId: FormatId,
    candidates: FormatId[],
  ): { targetId: FormatId; route: ConversionRoute } | null {
    let best: { targetId: FormatId; route: ConversionRoute } | null = null;

    for (const targetId of candidates) {
      const route = this.bestRoute(sourceId, targetId);
      if (route && (!best || route.totalCost < best.route.totalCost)) {
        best = { targetId, route };
      }
    }

    return best;
  }

  private dijkstra(sourceId: FormatId, targetId: FormatId): ConversionRoute | null {
    const dist = new Map<FormatId, number>();
    dist.set(sourceId, 0);

    const prev = new Map<FormatId, { edge: ConversionEdge; from: FormatId }>();

    const visited = new Set<FormatId>();

    const pq: Array<{ id: FormatId; cost: number }> = [{ id: sourceId, cost: 0 }];

    const insertSorted = (item: { id: FormatId; cost: number }) => {
      let low = 0;
      let high = pq.length;
      while (low < high) {
        const mid = (low + high) >> 1;
        if (pq[mid].cost < item.cost) {
          low = mid + 1;
        } else {
          high = mid;
        }
      }
      pq.splice(low, 0, item);
    };

    while (pq.length > 0) {
      const { id: current, cost: currentCost } = pq.shift()!;

      if (visited.has(current)) continue;
      visited.add(current);

      if (current === targetId) {
        return this.reconstructRoute(prev, targetId, currentCost);
      }

      const neighbors = this.adj.get(current) ?? [];
      for (const { edge, target } of neighbors) {
        if (visited.has(target)) continue;

        if (this.isBridgeEdge(current, target) && target !== targetId) {
          continue;
        }

        const newCost = currentCost + edge.cost;
        const existing = dist.get(target);

        if (existing === undefined || newCost < existing) {
          dist.set(target, newCost);
          prev.set(target, { edge, from: current });
          insertSorted({ id: target, cost: newCost });
        }
      }
    }

    return null; // No route found
  }

  private reconstructRoute(
    prev: Map<FormatId, { edge: ConversionEdge; from: FormatId }>,
    targetId: FormatId,
    totalCost: number,
  ): ConversionRoute {
    const edges: ConversionEdge[] = [];
    let current: FormatId | undefined = targetId;

    while (current) {
      const entry = prev.get(current);
      if (!entry) break;
      edges.unshift(entry.edge);
      current = entry.from;
    }

    return { edges, totalCost };
  }

  getAllEdges(): readonly ConversionEdge[] {
    return this.allEdges;
  }

  getHandlerIds(): readonly HandlerId[] {
    return Array.from(this.handlerIds);
  }

  getEdgesFrom(formatId: FormatId): readonly ConversionEdge[] {
    return (this.adj.get(formatId) ?? []).map((e) => e.edge);
  }

  getEdgesTo(formatId: FormatId): readonly ConversionEdge[] {
    return this.allEdges.filter((e) => e.to === formatId);
  }

  clearCache(): void {
    this.reachableCache.clear();
    this.routeCache.clear();
  }
}
