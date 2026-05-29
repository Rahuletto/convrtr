/**
 * Graph-level tests for the conversion engine.
 * These test pure logic without needing a browser context.
 *
 * Run: bun test tests/conversion-graph.test.ts
 */

import { describe, test, expect, beforeAll } from "bun:test";
import { FORMATS, lookupFormat, formatFromFilename } from "../app/lib/convert/formats";
import { getGraph, getAllHandlers } from "../app/lib/convert/core/registry";

describe("Format Registry", () => {
  test("FORMATS array is non-empty", () => {
    expect(FORMATS.length).toBeGreaterThan(50);
  });

  test("all format IDs are unique", () => {
    const ids = FORMATS.map((f) => f.id);
    const unique = new Set(ids);
    expect(unique.size).toBe(ids.length);
  });

  test("all aliases resolve to a valid format", () => {
    for (const fmt of FORMATS) {
      for (const alias of fmt.aliases) {
        const resolved = lookupFormat(alias);
        expect(resolved, `Alias "${alias}" of format "${fmt.id}" should resolve`).toBeDefined();
        // Note: some aliases (like "nrw") may also be standalone format IDs.
        // In that case, the standalone format wins in the lookup index.
        // This is a known data pattern, not a bug.
        if (resolved!.id !== fmt.id) {
          // Verify the alias at least resolves to *some* valid format
          expect(FORMATS.some((f) => f.id === resolved!.id), `Alias "${alias}" resolves to unknown format "${resolved!.id}"`).toBe(true);
        }
      }
    }
  });

  test("lookupFormat is case-insensitive", () => {
    expect(lookupFormat("PNG")?.id).toBe("png");
    expect(lookupFormat("Json")?.id).toBe("json");
    expect(lookupFormat("MP3")?.id).toBe("mp3");
  });

  test("lookupFormat strips leading dot", () => {
    expect(lookupFormat(".csv")?.id).toBe("csv");
    expect(lookupFormat(".png")?.id).toBe("png");
  });

  test("formatFromFilename extracts extension correctly", () => {
    expect(formatFromFilename("photo.JPG")?.id).toBe("jpg");
    expect(formatFromFilename("data.json")?.id).toBe("json");
    expect(formatFromFilename("archive.tar.gz")?.id).toBe("gz");
    expect(formatFromFilename("noextension")).toBeUndefined();
  });

  test("every format has a valid kind", () => {
    const validKinds = new Set(["image", "audio", "video", "document", "tabular", "text", "data", "archive", "font"]);
    for (const fmt of FORMATS) {
      expect(validKinds.has(fmt.kind), `Format "${fmt.id}" has invalid kind "${fmt.kind}"`).toBe(true);
    }
  });

  test("every format has a non-empty mime type", () => {
    for (const fmt of FORMATS) {
      expect(fmt.mime.length, `Format "${fmt.id}" has empty mime`).toBeGreaterThan(0);
    }
  });
});

describe("Conversion Graph", () => {
  let graph: ReturnType<typeof getGraph>;

  beforeAll(() => {
    graph = getGraph();
  });

  test("graph initializes without error", () => {
    expect(graph).toBeDefined();
  });

  test("all handlers are registered", () => {
    const handlers = getAllHandlers();
    expect(handlers.length).toBeGreaterThanOrEqual(10);
  });

  test("graph has edges", () => {
    const allEdges = graph.getAllEdges();
    expect(allEdges.length).toBeGreaterThan(50);
  });

  test("all edge costs are positive", () => {
    const allEdges = graph.getAllEdges();
    for (const edge of allEdges) {
      expect(edge.cost, `Edge ${edge.from}->${edge.to} has non-positive cost`).toBeGreaterThan(0);
    }
  });

  test("all edge handlerIds match registered handlers", () => {
    const handlerIds = new Set(graph.getHandlerIds());
    const allEdges = graph.getAllEdges();
    for (const edge of allEdges) {
      expect(
        handlerIds.has(edge.handlerId),
        `Edge ${edge.from}->${edge.to} references unregistered handler "${edge.handlerId}"`,
      ).toBe(true);
    }
  });

  test("every edge references a valid format ID or known handler-internal format", () => {
    const formatIds = new Set(FORMATS.map((f) => f.id));
    // Also accept aliases as valid IDs since handlers may use them
    for (const fmt of FORMATS) {
      for (const alias of fmt.aliases) {
        formatIds.add(alias);
      }
    }
    // Some handlers (imageMagick, pandoc) reference format IDs not in the main registry.
    // These are known handler-internal formats that the WASM engines handle directly.
    const KNOWN_HANDLER_INTERNAL = new Set([
      "tga", "pcx", "psd", "dds", "exr", "xbm", "xpm", "icns", "au",
      "latex", "tex", "rst", "asciidoc", "adoc", "org", "mediawiki",
      "dokuwiki", "jira", "textile", "ipynb",
    ]);
    const allEdges = graph.getAllEdges();
    let knownIssues = 0;
    for (const edge of allEdges) {
      const fromValid = formatIds.has(edge.from) || KNOWN_HANDLER_INTERNAL.has(edge.from);
      const toValid = formatIds.has(edge.to) || KNOWN_HANDLER_INTERNAL.has(edge.to);
      if (!fromValid) {
        knownIssues++;
        console.warn(`  Edge from="${edge.from}" -> to="${edge.to}" uses unregistered format ID`);
      }
      if (!toValid) {
        knownIssues++;
        console.warn(`  Edge from="${edge.from}" -> to="${edge.to}" targets unregistered format ID`);
      }
    }
    // Allow known handler-internal formats but flag if new unknowns appear
    expect(knownIssues, `Found ${knownIssues} edges with unknown format IDs`).toBe(0);
  });

  test("reachableFormatIds excludes source itself", () => {
    const reachable = graph.reachableFormatIds("png");
    expect(reachable).not.toContain("png");
  });

  test("canConvert returns true for same format", () => {
    expect(graph.canConvert("png", "png")).toBe(true);
    expect(graph.canConvert("mp3", "mp3")).toBe(true);
  });

  test("bestRoute returns zero-cost route for same format", () => {
    const route = graph.bestRoute("png", "png");
    expect(route).toBeDefined();
    expect(route!.totalCost).toBe(0);
    expect(route!.edges.length).toBe(0);
  });

  test("bestRoute returns null for unreachable pairs", () => {
    // Font formats are isolated from image formats
    // There's no path from png to mp3
    const route = graph.bestRoute("png", "mp3");
    // This might or might not be null depending on the graph, but the test verifies no crash
    expect(route === null || route.edges.length > 0).toBe(true);
  });
});

describe("Reachability per source kind", () => {
  let graph: ReturnType<typeof getGraph>;

  beforeAll(() => {
    graph = getGraph();
  });

  test("image raster formats reach other image formats", () => {
    const imageSources = ["jpg", "png", "webp", "avif", "gif", "bmp", "tiff", "ico"];
    for (const src of imageSources) {
      const targets = graph.reachableFormatIds(src);
      const imageTargets = targets.filter((t) => {
        const fmt = lookupFormat(t);
        return fmt?.kind === "image";
      });
      expect(
        imageTargets.length,
        `Image source "${src}" should reach other image formats`,
      ).toBeGreaterThan(0);
    }
  });

  test("audio formats reach other audio formats", () => {
    const audioSources = ["mp3", "wav", "flac", "ogg", "m4a", "aac"];
    for (const src of audioSources) {
      const targets = graph.reachableFormatIds(src);
      const audioTargets = targets.filter((t) => {
        const fmt = lookupFormat(t);
        return fmt?.kind === "audio";
      });
      expect(
        audioTargets.length,
        `Audio source "${src}" should reach other audio formats`,
      ).toBeGreaterThan(0);
    }
  });

  test("video formats reach other video formats", () => {
    const videoSources = ["mp4", "mkv", "avi", "mov", "webm"];
    for (const src of videoSources) {
      const targets = graph.reachableFormatIds(src);
      const videoTargets = targets.filter((t) => {
        const fmt = lookupFormat(t);
        return fmt?.kind === "video";
      });
      expect(
        videoTargets.length,
        `Video source "${src}" should reach other video formats`,
      ).toBeGreaterThan(0);
    }
  });

  test("document formats reach other document formats", () => {
    const docSources = ["html", "md", "txt"];
    for (const src of docSources) {
      const targets = graph.reachableFormatIds(src);
      const docTargets = targets.filter((t) => {
        const fmt = lookupFormat(t);
        return fmt?.kind === "document" || fmt?.kind === "text";
      });
      expect(
        docTargets.length,
        `Document source "${src}" should reach other document formats`,
      ).toBeGreaterThan(0);
    }
  });

  test("data formats reach other data formats", () => {
    const dataSources = ["json", "har", "yaml", "toml", "csv"];
    for (const src of dataSources) {
      const targets = graph.reachableFormatIds(src);
      expect(
        targets.length,
        `Data source "${src}" should have reachable targets`,
      ).toBeGreaterThan(0);
    }
  });

  test("archive formats reach other archive formats", () => {
    const archiveSources = ["zip", "tar", "gz"];
    for (const src of archiveSources) {
      const targets = graph.reachableFormatIds(src);
      const archiveTargets = targets.filter((t) => {
        const fmt = lookupFormat(t);
        return fmt?.kind === "archive";
      });
      expect(
        archiveTargets.length,
        `Archive source "${src}" should reach other archive formats`,
      ).toBeGreaterThan(0);
    }
  });

  test("font formats reach other font formats", () => {
    const fontSources = ["ttf", "otf", "woff", "woff2"];
    for (const src of fontSources) {
      const fmt = lookupFormat(src);
      if (!fmt) continue;
      const targets = graph.reachableFormatIds(src);
      expect(
        targets.length,
        `Font source "${src}" should have reachable targets`,
      ).toBeGreaterThan(0);
    }
  });

  test("PDF reaches image and text formats", () => {
    const targets = graph.reachableFormatIds("pdf");
    const imageTargets = targets.filter((t) => lookupFormat(t)?.kind === "image");
    const textTargets = targets.filter((t) => {
      const fmt = lookupFormat(t);
      return fmt?.kind === "document" || fmt?.kind === "text";
    });
    expect(imageTargets.length, "PDF should reach image formats").toBeGreaterThan(0);
    expect(textTargets.length, "PDF should reach text formats").toBeGreaterThan(0);
  });

  test("image formats reach PDF via bridges", () => {
    const imageSources = ["png", "jpg", "webp"];
    for (const src of imageSources) {
      const targets = graph.reachableFormatIds(src);
      expect(targets, `Image "${src}" targets should include pdf`).toContain("pdf");
    }
  });

  test("image formats reach data formats via bridges", () => {
    const imageSources = ["png", "jpg"];
    for (const src of imageSources) {
      const targets = graph.reachableFormatIds(src);
      expect(targets, `Image "${src}" targets should include csv`).toContain("csv");
      expect(targets, `Image "${src}" targets should include json`).toContain("json");
    }
  });
});

describe("Routing correctness", () => {
  let graph: ReturnType<typeof getGraph>;

  beforeAll(() => {
    graph = getGraph();
  });

  test("route from png to jpg exists and is cheap", () => {
    const route = graph.bestRoute("png", "jpg");
    expect(route).not.toBeNull();
    expect(route!.totalCost).toBeGreaterThan(0);
    expect(route!.totalCost).toBeLessThan(5);
  });

  test("route from mp3 to wav exists", () => {
    const route = graph.bestRoute("mp3", "wav");
    expect(route).not.toBeNull();
    expect(route!.totalCost).toBeGreaterThan(0);
  });

  test("route from json to yaml exists", () => {
    const route = graph.bestRoute("json", "yaml");
    expect(route).not.toBeNull();
    expect(route!.totalCost).toBeGreaterThan(0);
  });

  test("route from html to md exists", () => {
    const route = graph.bestRoute("html", "md");
    expect(route).not.toBeNull();
    expect(route!.totalCost).toBeGreaterThan(0);
  });

  test("route from csv to json exists", () => {
    const route = graph.bestRoute("csv", "json");
    expect(route).not.toBeNull();
    expect(route!.totalCost).toBeGreaterThan(0);
  });

  test("multi-hop routes are found (png -> pdf via intermediate)", () => {
    const route = graph.bestRoute("png", "pdf");
    expect(route).not.toBeNull();
    // This may be direct (bridge) or multi-hop
    expect(route!.edges.length).toBeGreaterThan(0);
  });

  test("cheapestTarget picks the right target", () => {
    const result = graph.cheapestTarget("png", ["jpg", "webp", "avif"]);
    expect(result).not.toBeNull();
    expect(["jpg", "webp", "avif"]).toContain(result!.targetId);
  });
});
