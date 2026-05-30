import { useState, useMemo } from "react";
import { Link, ViewTransitions } from "manicjs";
import { ConvertBodyTheme } from "@/components/ConvertBodyTheme";
import { getGraph, getAllHandlers } from "@/lib/convert/core/registry";
import { FORMATS, type FormatSpec, type Matter } from "@/lib/convert/formats";

const KIND_LABELS: Record<Matter, string> = {
  image: "Image",
  video: "Video",
  audio: "Audio",
  document: "Document",
  tabular: "Tabular",
  text: "Text",
  data: "Data",
  archive: "Archive",
  font: "Font",
};

const KIND_ORDER: Matter[] = [
  "image",
  "video",
  "audio",
  "document",
  "tabular",
  "text",
  "data",
  "archive",
  "font",
];

const KIND_COLORS: Record<
  Matter,
  { bg: string; text: string; border: string; edge: string; band: string }
> = {
  image: {
    bg: "#ff9e48",
    text: "#0e0e0e",
    border: "#c96500",
    edge: "#ff9e48",
    band: "rgba(255,158,72,0.08)",
  },
  video: {
    bg: "#ffb3ef",
    text: "#0e0e0e",
    border: "#b83fa0",
    edge: "#ffb3ef",
    band: "rgba(255,179,239,0.10)",
  },
  audio: {
    bg: "#9fa0d4",
    text: "#0e0e0e",
    border: "#4040a0",
    edge: "#9fa0d4",
    band: "rgba(159,160,212,0.10)",
  },
  document: {
    bg: "#9ddef1",
    text: "#0e0e0e",
    border: "#2080a8",
    edge: "#9ddef1",
    band: "rgba(157,222,241,0.10)",
  },
  tabular: {
    bg: "#4fbf6b",
    text: "#0e0e0e",
    border: "#206040",
    edge: "#4fbf6b",
    band: "rgba(79,191,107,0.10)",
  },
  text: {
    bg: "#def471",
    text: "#0e0e0e",
    border: "#708000",
    edge: "#def471",
    band: "rgba(222,244,113,0.12)",
  },
  data: {
    bg: "#def471",
    text: "#0e0e0e",
    border: "#708000",
    edge: "#def471",
    band: "rgba(222,244,113,0.12)",
  },
  archive: {
    bg: "#ff9e48",
    text: "#0e0e0e",
    border: "#c96500",
    edge: "#ff9e48",
    band: "rgba(255,158,72,0.08)",
  },
  font: {
    bg: "#9fa0d4",
    text: "#0e0e0e",
    border: "#4040a0",
    edge: "#9fa0d4",
    band: "rgba(159,160,212,0.10)",
  },
};

const graph = getGraph();
const allHandlers = getAllHandlers();
const allEdges = graph.getAllEdges();

// ── Layout constants ────────────────────────────────────────────────────────
const NW = 64; // node width
const NH = 26; // node height
const COL_GAP = 82; // gap between sub-columns (tight within a group)
const GROUP_GAP = 50; // extra gap between different kind-groups
const ROW_GAP = 38; // vertical row pitch
const MAX_ROWS = 15; // max nodes per sub-column before wrapping
const PAD_X = 32;
const PAD_Y = 44; // room for header label

interface NodeLayout {
  id: string;
  label: string;
  kind: Matter;
  x: number;
  y: number;
}

interface KindBand {
  kind: Matter;
  x: number; // left edge of band
  width: number; // total width spanning all sub-cols
  labelX: number; // center x for label
}

interface MobileBand {
  kind: Matter;
  x: number;
  y: number;
  width: number;
  height: number;
  labelX: number;
  labelY: number;
}

function buildDesktopLayout(): {
  nodes: NodeLayout[];
  svgW: number;
  svgH: number;
  bands: KindBand[];
  renderEdges: typeof allEdges;
  nodeMap: Map<string, NodeLayout>;
  NW: number;
  NH: number;
} {
  const connectedIds = new Set(allEdges.flatMap((e) => [e.from, e.to]));

  // Deduplicate by id — keep first occurrence only
  const seenId = new Set<string>();
  const unique = FORMATS.filter((f) => {
    if (seenId.has(f.id)) return false;
    seenId.add(f.id);
    return connectedIds.has(f.id);
  });

  // Group by kind (in ORDER)
  const grouped = new Map<Matter, FormatSpec[]>();
  for (const kind of KIND_ORDER) {
    const grp = unique.filter((f) => f.kind === kind);
    if (grp.length > 0) grouped.set(kind, grp);
  }

  const nodes: NodeLayout[] = [];
  const bands: KindBand[] = [];
  let cursorX = PAD_X; // left x of current sub-column
  let maxSvgH = 0;

  for (const [kind, fmts] of grouped.entries()) {
    const numSubCols = Math.ceil(fmts.length / MAX_ROWS);
    const bandStartX = cursorX;

    for (let sc = 0; sc < numSubCols; sc++) {
      const slice = fmts.slice(sc * MAX_ROWS, (sc + 1) * MAX_ROWS);
      slice.forEach((fmt, row) => {
        nodes.push({
          id: fmt.id,
          label: fmt.label,
          kind,
          x: cursorX,
          y: PAD_Y + row * ROW_GAP,
        });
      });

      const colBottom = PAD_Y + (slice.length - 1) * ROW_GAP + NH;
      if (colBottom > maxSvgH) maxSvgH = colBottom;

      // advance cursor: within a group use tighter COL_GAP
      cursorX += NW + COL_GAP;
    }

    // record band
    const bandWidth = cursorX - bandStartX - COL_GAP; // trim trailing gap
    bands.push({
      kind,
      x: bandStartX - 6,
      width: bandWidth + 12,
      labelX: bandStartX + bandWidth / 2,
    });

    // extra space between groups
    cursorX += GROUP_GAP - COL_GAP;
  }

  const svgW = cursorX - GROUP_GAP + COL_GAP + PAD_X;
  const svgH = maxSvgH + PAD_Y;

  const nodeMap = new Map<string, NodeLayout>(nodes.map((n) => [n.id, n]));
  const renderEdges = (() => {
    const seen = new Set<string>();
    const nodeSet = new Set(nodes.map((n) => n.id));
    return allEdges.filter((e) => {
      const k = `${e.from}->${e.to}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return nodeSet.has(e.from) && nodeSet.has(e.to);
    });
  })();

  return { nodes, svgW, svgH, bands, renderEdges, nodeMap, NW, NH };
}

function buildMobileLayout(): {
  nodes: NodeLayout[];
  svgW: number;
  svgH: number;
  bands: MobileBand[];
  renderEdges: typeof allEdges;
  nodeMap: Map<string, NodeLayout>;
  NW: number;
  NH: number;
} {
  const connectedIds = new Set(allEdges.flatMap((e) => [e.from, e.to]));
  const seenId = new Set<string>();
  const unique = FORMATS.filter((f) => {
    if (seenId.has(f.id)) return false;
    seenId.add(f.id);
    return connectedIds.has(f.id);
  });

  const grouped = new Map<Matter, FormatSpec[]>();
  for (const kind of KIND_ORDER) {
    const grp = unique.filter((f) => f.kind === kind);
    if (grp.length > 0) grouped.set(kind, grp);
  }

  const MOB_NW = 54;
  const MOB_NH = 24;
  const MOB_PAD_X = 12;
  const MOB_COL_GAP = 10;
  const MOB_ROW_GAP = 32;
  const MOB_GROUP_GAP = 28;
  const MOB_W = 350; // Total width for the mobile view

  const nodes: NodeLayout[] = [];
  const bands: MobileBand[] = [];
  let cursorY = 24;

  for (const [kind, fmts] of grouped.entries()) {
    const bandStartY = cursorY - 14;
    const labelY = cursorY - 4;
    cursorY += 12; // space for category label

    const maxNodesPerRow = 5;
    const numRows = Math.ceil(fmts.length / maxNodesPerRow);

    for (let r = 0; r < numRows; r++) {
      const slice = fmts.slice(r * maxNodesPerRow, (r + 1) * maxNodesPerRow);
      const rowWidth = slice.length * MOB_NW + (slice.length - 1) * MOB_COL_GAP;
      const startX = MOB_PAD_X + (MOB_W - 2 * MOB_PAD_X - rowWidth) / 2;

      slice.forEach((fmt, col) => {
        nodes.push({
          id: fmt.id,
          label: fmt.label,
          kind,
          x: startX + col * (MOB_NW + MOB_COL_GAP),
          y: cursorY,
        });
      });

      cursorY += MOB_NH + MOB_ROW_GAP;
    }

    const bandEndY = cursorY - MOB_ROW_GAP + 8;
    bands.push({
      kind,
      x: MOB_PAD_X - 6,
      y: bandStartY,
      width: MOB_W - 2 * MOB_PAD_X + 12,
      height: bandEndY - bandStartY,
      labelX: MOB_W / 2,
      labelY,
    });

    cursorY += MOB_GROUP_GAP;
  }

  const svgH = cursorY;

  const nodeMap = new Map<string, NodeLayout>(nodes.map((n) => [n.id, n]));
  const renderEdges = (() => {
    const seen = new Set<string>();
    const nodeSet = new Set(nodes.map((n) => n.id));
    return allEdges.filter((e) => {
      const k = `${e.from}->${e.to}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return nodeSet.has(e.from) && nodeSet.has(e.to);
    });
  })();

  return {
    nodes,
    svgW: MOB_W,
    svgH,
    bands,
    renderEdges,
    nodeMap,
    NW: MOB_NW,
    NH: MOB_NH,
  };
}

function horizontalBezier(x1: number, y1: number, x2: number, y2: number): string {
  const mx = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
}

function verticalBezier(x1: number, y1: number, x2: number, y2: number): string {
  const my = (y1 + y2) / 2;
  return `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
}

// ── Static layouts (computed once at module load) ───────────────────────────
const desktopLayout = buildDesktopLayout();
const mobileLayout = buildMobileLayout();

import { Metadata } from "@manicjs/seo/metadata";
import { useEffect } from "react";

// ── Component ──────────────────────────────────────────────────────────────
export default function FormatsPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mql = window.matchMedia("(max-width: 1023px)");
    setIsMobile(mql.matches);
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, []);

  const layout = isMobile ? mobileLayout : desktopLayout;
  const { nodes, svgW, svgH, bands, renderEdges, nodeMap, NW, NH } = layout;

  const active = selected ?? hovered;

  const reachableFrom = useMemo(() => {
    if (!active) return new Set<string>();
    return new Set(graph.reachableTargets(active).map((t) => t.id));
  }, [active]);

  const reachableTo = useMemo(() => {
    if (!active) return new Set<string>();
    return new Set(graph.getEdgesTo(active).map((e) => e.from));
  }, [active]);

  const activeEdgeKeys = useMemo(() => {
    if (!active) return new Set<string>();
    return new Set(
      renderEdges
        .filter((e) => e.from === active || e.to === active)
        .map((e) => `${e.from}->${e.to}`),
    );
  }, [active, renderEdges]);

  const stats = useMemo(() => {
    const u = new Set(allEdges.flatMap((e) => [e.from, e.to]));
    return {
      formats: u.size,
      connections: allEdges.length,
      handlers: allHandlers.length,
    };
  }, []);

  const activeFormat = active ? FORMATS.find((f) => f.id === active) : null;

  return (
    <>
      <Metadata
        title="convrtr | supported formats & conversion graph"
        description={`Explore all supported conversion paths on convrtr. Currently supporting ${stats.formats} formats and ${stats.connections} interactive conversion routes.`}
      />
      <ConvertBodyTheme />
      <main
        style={{
          height: "100dvh",
          overflow: "hidden",
          background: "var(--theme-green)",
          color: "var(--theme-foreground)",
          display: "flex",
          flexDirection: "column",
          padding: "2rem 2.5rem 1.5rem",
          gap: "0.85rem",
          boxSizing: "border-box",
          position: "relative",
        }}
      >
        {/* ── Header ── */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "1.2rem",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", gap: "1.2rem", flexWrap: "wrap" }}>
            <ViewTransitions.h1
              name="logo"
              className="headfont"
              style={{ fontSize: "3.2rem", lineHeight: 1, margin: 0 }}
            >
              formats
            </ViewTransitions.h1>
            <p
              style={{
                fontSize: "0.9rem",
                fontWeight: 700,
                opacity: 0.55,
                margin: 0,
              }}
            >
              {stats.formats} formats · {stats.connections} connections
            </p>
          </div>

          <Link
            to="/convert"
            style={{
              padding: "0.75rem 2rem",
              background: "#e9e9de",
              border: "4px solid #0e0e0e",
              borderRadius: "9999px",
              fontWeight: 800,
              fontSize: "1rem",
              cursor: "pointer",
              textDecoration: "none",
              color: "#0e0e0e",
              transition: "transform 0.15s ease-out",
              textAlign: "center",
            }}
            className="hover:scale-[1.02] active:scale-[0.97]"
          >
            ← Back
          </Link>
        </div>

        {/* ── Info bar ── */}
        <div
          style={{
            flexShrink: 0,
            height: "3rem",
            display: "flex",
            alignItems: "center",
            gap: "0.75rem",
            padding: "0 1rem",
            background: active ? "#e9e9de" : "rgba(233,233,222,0.25)",
            border: `2.5px solid ${active ? "#0e0e0e" : "transparent"}`,
            borderRadius: "0.85rem",
            transition: "all 0.18s ease",
          }}
        >
          {active && activeFormat ? (
            <>
              <span
                style={{
                  padding: "0.2rem 0.65rem",
                  borderRadius: "9999px",
                  fontWeight: 900,
                  fontSize: "0.72rem",
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  background: KIND_COLORS[activeFormat.kind].bg,
                  border: `2px solid ${KIND_COLORS[activeFormat.kind].border}`,
                }}
              >
                {KIND_LABELS[activeFormat.kind]}
              </span>
              <span style={{ fontWeight: 900, fontSize: "1rem" }}>{activeFormat.label}</span>
              <span style={{ opacity: 0.5, fontSize: "0.82rem", fontWeight: 700 }}>
                → <strong>{reachableFrom.size}</strong> formats&nbsp;&nbsp; ←{" "}
                <strong>{reachableTo.size}</strong> formats
              </span>
              <button
                style={{
                  marginLeft: "auto",
                  background: "none",
                  border: "2px solid #0e0e0e",
                  borderRadius: "9999px",
                  padding: "0.1rem 0.65rem",
                  cursor: "pointer",
                  fontSize: "0.75rem",
                  fontWeight: 800,
                }}
                onClick={() => setSelected(null)}
              >
                clear
              </button>
            </>
          ) : (
            <span style={{ opacity: 0.45, fontSize: "0.85rem", fontWeight: 700 }}>
              Hover or click a node to explore connections
            </span>
          )}
        </div>

        {/* ── Graph canvas ── */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            background: "#e9e9de",
            border: "3px solid #0e0e0e",
            borderRadius: "1.25rem",
            overflow: "auto",
            viewTransitionName: "formats-graph",
          }}
        >
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            width="100%"
            height={isMobile ? svgH : "100%"}
            preserveAspectRatio={isMobile ? undefined : "xMidYMid meet"}
            style={{ display: "block" }}
          >
            {/* ── Kind group background bands ── */}
            {bands.map((band: KindBand | MobileBand) => {
              const c = KIND_COLORS[band.kind];
              if (isMobile) {
                const mobBand = band as MobileBand;
                return (
                  <g key={`band-${mobBand.kind}`}>
                    <rect
                      x={mobBand.x}
                      y={mobBand.y}
                      width={mobBand.width}
                      height={mobBand.height}
                      rx={8}
                      fill={c.band}
                      stroke={c.border}
                      strokeWidth={0.5}
                      strokeOpacity={0.3}
                    />
                    <text
                      x={mobBand.labelX}
                      y={mobBand.labelY}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={8}
                      fontWeight={900}
                      fill={c.border}
                      letterSpacing="0.1em"
                      fontFamily="'Bitroad', system-ui, sans-serif"
                      style={{ userSelect: "none" }}
                    >
                      {KIND_LABELS[mobBand.kind].toUpperCase()}
                    </text>
                  </g>
                );
              } else {
                const deskBand = band as KindBand;
                return (
                  <g key={`band-${deskBand.kind}`}>
                    <rect
                      x={deskBand.x}
                      y={PAD_Y - 28}
                      width={deskBand.width}
                      height={svgH - PAD_Y + 28 - PAD_Y / 2}
                      rx={10}
                      fill={c.band}
                      stroke={c.border}
                      strokeWidth={0.5}
                      strokeOpacity={0.3}
                    />
                    <text
                      x={deskBand.labelX}
                      y={PAD_Y - 14}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={8.5}
                      fontWeight={900}
                      fill={c.border}
                      letterSpacing="0.12em"
                      fontFamily="'Bitroad', system-ui, sans-serif"
                      style={{ userSelect: "none" }}
                    >
                      {KIND_LABELS[deskBand.kind].toUpperCase()}
                    </text>
                  </g>
                );
              }
            })}

            {/* ── Edges ── */}
            <g style={{ pointerEvents: "none" }}>
              {renderEdges.map((edge) => {
                const fn = nodeMap.get(edge.from);
                const tn = nodeMap.get(edge.to);
                if (!fn || !tn) return null;

                const key = `${edge.from}->${edge.to}`;
                const isActive = activeEdgeKeys.has(key);
                const isFaded = !!active && !isActive;
                const color = KIND_COLORS[fn.kind].edge;

                const d = isMobile
                  ? verticalBezier(fn.x + NW / 2, fn.y + NH, tn.x + NW / 2, tn.y)
                  : horizontalBezier(fn.x + NW, fn.y + NH / 2, tn.x, tn.y + NH / 2);

                return (
                  <path
                    key={key}
                    d={d}
                    fill="none"
                    stroke={isActive ? color : "#0e0e0e"}
                    strokeWidth={isActive ? 2 : 0.7}
                    strokeOpacity={isActive ? 0.88 : isFaded ? 0.035 : 0.1}
                    style={{
                      transition: "stroke 0.15s, stroke-width 0.15s, stroke-opacity 0.15s",
                    }}
                  />
                );
              })}
            </g>

            {/* ── Nodes ── */}
            <g>
              {nodes.map((node) => {
                const isActive = active === node.id;
                const isReachFrom = reachableFrom.has(node.id);
                const isReachTo = reachableTo.has(node.id);
                const isConnected = isReachFrom || isReachTo;
                const isDimmed = !!active && !isActive && !isConnected;
                const c = KIND_COLORS[node.kind];

                const bg = isActive ? "#0e0e0e" : isDimmed ? "#c8c8bc" : c.bg;
                const fg = isActive ? c.bg : isDimmed ? "rgba(14,14,14,0.28)" : c.text;
                const stroke = isActive ? "#0e0e0e" : isDimmed ? "rgba(14,14,14,0.12)" : c.border;
                const sw = isActive || isConnected ? 2.5 : 1.5;
                const cx = node.x + NW / 2;
                const cy = node.y + NH / 2;
                const scale = isActive ? 1.12 : isConnected ? 1.07 : 1;

                return (
                  <g
                    key={node.id}
                    style={{
                      cursor: "pointer",
                      transform: `translate(${cx}px,${cy}px) scale(${scale}) translate(${-cx}px,${-cy}px)`,
                      transition: "transform 0.13s ease",
                    }}
                    onClick={() => setSelected((p) => (p === node.id ? null : node.id))}
                    onMouseEnter={() => setHovered(node.id)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    {isActive && (
                      <rect
                        x={node.x + 2}
                        y={node.y + 2}
                        width={NW}
                        height={NH}
                        rx={NH / 2}
                        fill="#0e0e0e"
                        opacity={0.18}
                      />
                    )}
                    <rect
                      x={node.x}
                      y={node.y}
                      width={NW}
                      height={NH}
                      rx={NH / 2}
                      fill={bg}
                      stroke={stroke}
                      strokeWidth={sw}
                      style={{ transition: "fill 0.13s, stroke 0.13s" }}
                    />
                    <text
                      x={cx}
                      y={cy}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={isMobile ? 8.5 : 10}
                      fontWeight={900}
                      fill={fg}
                      fontFamily="'Bitroad', system-ui, sans-serif"
                      style={{ userSelect: "none", transition: "fill 0.13s" }}
                    >
                      {node.label}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* ── Legend ── */}
        <div
          style={{
            flexShrink: 0,
            display: "flex",
            flexWrap: "wrap",
            gap: "0.4rem",
          }}
        >
          {KIND_ORDER.map((kind) => {
            if (!bands.some((b) => b.kind === kind)) return null;
            const c = KIND_COLORS[kind];
            return (
              <span
                key={`legend-${kind}`}
                style={{
                  padding: "0.15rem 0.6rem",
                  borderRadius: "9999px",
                  fontSize: "0.7rem",
                  fontWeight: 900,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  background: c.bg,
                  border: `2px solid ${c.border}`,
                  color: c.text,
                }}
              >
                {KIND_LABELS[kind]}
              </span>
            );
          })}
        </div>
      </main>
    </>
  );
}
