/**
 * Test harness route. Exposes conversion engine on window.__harness.
 */

import { useEffect, useState } from "react";

export default function TestHarness() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    async function init() {
      const { getGraph } = await import("@/lib/convert/core/registry");
      const { lookupFormat, FORMATS } = await import("@/lib/convert/formats");
      const { targetsFor } = await import("@/lib/convert/capabilities");
      const { convertOne } = await import("@/lib/convert/runConvert");

      const graph = getGraph();

      async function fetchFixture(sourceId: string): Promise<ArrayBuffer> {
        const res = await fetch(`/api/fixtures/${sourceId}`);
        if (!res.ok) throw new Error(`Fixture fetch failed for ${sourceId}: ${res.status}`);
        return res.arrayBuffer();
      }

      (window as unknown as { __harness: unknown }).__harness = {
        convertOne: async (sourceId: string, targetId: string, bytes?: ArrayBuffer) => {
          const source = lookupFormat(sourceId);
          const target = lookupFormat(targetId);
          if (!source) throw new Error(`Unknown source format: ${sourceId}`);
          if (!target) throw new Error(`Unknown target format: ${targetId}`);
          const ab = bytes ?? (await fetchFixture(sourceId));
          const file = new File([ab], `sample.${sourceId}`, { type: source.mime });
          const result = await convertOne(file, source, target);
          const buf = await result.blob.arrayBuffer();
          return {
            filename: result.filename,
            mime: result.blob.type,
            size: buf.byteLength,
          };
        },

        getGraph: () => ({
          reachableTargets: (sourceId: string) => {
            const source = lookupFormat(sourceId);
            if (!source) return [];
            return targetsFor(source).map((f) => f.id);
          },
          canConvert: (sourceId: string, targetId: string) => {
            return graph.canConvert(sourceId, targetId);
          },
          bestRoute: (sourceId: string, targetId: string) => {
            const route = graph.bestRoute(sourceId, targetId);
            if (!route) return null;
            return {
              edges: route.edges.map((e) => ({
                from: e.from,
                to: e.to,
                handlerId: e.handlerId,
              })),
            };
          },
        }),

        lookupFormat: (id: string) => {
          const f = lookupFormat(id);
          if (!f) return null;
          return { id: f.id, label: f.label, kind: f.kind, mime: f.mime, lossless: f.lossless };
        },

        getAllFormats: () => {
          return FORMATS.map((f) => ({
            id: f.id,
            label: f.label,
            kind: f.kind,
            mime: f.mime,
            lossless: f.lossless,
          }));
        },
      };

      setReady(true);
      console.log("[TestHarness] Ready");
    }

    init();
  }, []);

  return (
    <div style={{ padding: "2rem", fontFamily: "monospace" }}>
      <h1>Convrtr Test Harness</h1>
      <p>{ready ? "window.__harness is READY" : "Loading conversion engine..."}</p>
    </div>
  );
}
