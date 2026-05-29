/**
 * All-in-one conversion test. One browser page, every pair.
 * Batched from Node side to avoid page crashes.
 */

import { test, expect } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

const FM: Record<string, [string, string]> = {
  jpg: ["images/sample.jpg", "image/jpeg"], png: ["images/sample.png", "image/png"],
  webp: ["images/sample.webp", "image/webp"], avif: ["images/sample.avif", "image/avif"],
  gif: ["images/sample.gif", "image/gif"], bmp: ["images/sample.bmp", "image/bmp"],
  tiff: ["images/sample.tiff", "image/tiff"], ico: ["images/sample.ico", "image/x-icon"],
  svg: ["images/sample.svg", "image/svg+xml"], j2k: ["images/sample.j2k", "image/jp2"],
  pgm: ["images/sample.pgm", "image/x-portable-graymap"],
  ppm: ["images/sample.ppm", "image/x-portable-pixmap"],
  pnm: ["images/sample.pnm", "image/x-portable-anymap"],
  pbm: ["images/sample.pbm", "image/x-portable-bitmap"],
  pgx: ["images/sample.pgx", "image/x-jpeg-ls"],
  mp3: ["audio/sample.mp3", "audio/mpeg"], wav: ["audio/sample.wav", "audio/wav"],
  flac: ["audio/sample.flac", "audio/flac"], ogg: ["audio/sample.oga", "audio/ogg"],
  opus: ["audio/sample.opus", "audio/opus"], m4a: ["audio/sample.m4a", "audio/mp4"],
  aiff: ["audio/sample.aiff", "audio/aiff"], aac: ["audio/sample.aac", "audio/aac"],
  wma: ["audio/sample.wma", "audio/x-ms-wma"],
  mp4: ["video/sample.mp4", "video/mp4"], mov: ["video/sample.mov", "video/quicktime"],
  mkv: ["video/sample.mkv", "video/x-matroska"], avi: ["video/sample.avi", "video/x-msvideo"],
  mpeg: ["video/sample.mpeg", "video/mpeg"], ts: ["video/sample.ts", "video/mp2t"],
  flv: ["video/sample.flv", "video/x-flv"], "3gp": ["video/sample.3gp", "video/3gpp"],
  webm: ["video/sample.webm", "video/webm"],
  pdf: ["documents/sample.pdf", "application/pdf"],
  docx: ["documents/sample.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  odt: ["documents/sample.odt", "application/vnd.oasis.opendocument.text"],
  pptx: ["documents/sample.pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  odp: ["documents/sample.odp", "application/vnd.oasis.opendocument.presentation"],
  html: ["documents/sample.html", "text/html"], md: ["documents/sample.md", "text/markdown"],
  txt: ["documents/sample.txt", "text/plain"], rtf: ["documents/sample.rtf", "application/rtf"],
  epub: ["documents/sample.epub", "application/epub+zip"],
  xlsx: ["tabular/sample.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  csv: ["tabular/sample.csv", "text/csv"], tsv: ["tabular/sample.tsv", "text/tab-separated-values"],
  ods: ["tabular/sample.ods", "application/vnd.oasis.opendocument.spreadsheet"],
  json: ["data/sample.json", "application/json"], har: ["data/sample.har", "application/json"],
  yaml: ["data/sample.yaml", "text/yaml"],
  toml: ["data/sample.toml", "text/toml"], ini: ["data/sample.ini", "text/plain"],
  json5: ["data/sample.json5", "application/json5"], jsonc: ["data/sample.jsonc", "application/json"],
  sqlite: ["data/sample.sqlite", "application/x-sqlite3"],
  zip: ["archives/sample.zip", "application/zip"], tar: ["archives/sample.tar", "application/x-tar"],
  gz: ["archives/sample.gz", "application/gzip"], bz2: ["archives/sample.bz2", "application/x-bzip2"],
  xz: ["archives/sample.xz", "application/x-xz"], lzma: ["archives/sample.lzma", "application/x-lzma"],
};

async function ensureHarness(page: import("@playwright/test").Page) {
  page.on("console", (msg) => {
    const type = msg.type();
    if (type === "warning" || type === "error") {
      console.log(`[browser:${type}] ${msg.text()}`);
    }
  });
  try {
    await page.goto("/test-harness", { waitUntil: "networkidle" });
  } catch (err: unknown) {
    const error = err as { message?: string } | null | undefined;
    if (error?.message?.includes("Cannot navigate to invalid URL") || error?.message?.includes("Relative URL")) {
      await page.goto("http://localhost:6070/test-harness", { waitUntil: "networkidle" });
    } else {
      throw err;
    }
  }
  await page.waitForFunction(() => !!(window as unknown as { __harness?: unknown }).__harness, { timeout: 60_000 });
}

async function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer!));
}

async function runSingle(
  page: import("@playwright/test").Page,
  src: string,
  tgt: string,
): Promise<{ ok: boolean; error?: string; size?: number; timeMs?: number }> {
  const result = await withTimeout(
    page.evaluate(
      async ({ src, tgt }) => {
        const h = (window as unknown as { __harness: { convertOne: (src: string, tgt: string) => Promise<{ size: number }> } }).__harness;
        const t0 = performance.now();
        try {
          const r = await h.convertOne(src, tgt);
          return { ok: true, size: r.size, timeMs: Math.round(performance.now() - t0) };
        } catch (e: unknown) {
          const errMsg = e instanceof Error ? e.message : String(e);
          return { ok: false, error: errMsg.substring(0, 300), timeMs: Math.round(performance.now() - t0) };
        }
      },
      { src, tgt },
    ),
    120_000,
    `convert ${src}->${tgt}`,
  );
  return result;
}

test("all conversions", async ({ page }) => {
  test.setTimeout(600_000);

  await ensureHarness(page);

  // Verify API
  const apiOk = await page.evaluate(async () => {
    const res = await fetch("/api/fixtures/png");
    return res.ok && (await res.arrayBuffer()).byteLength > 0;
  });
  expect(apiOk, "API fixture endpoint should work").toBe(true);

  // Get reachable targets for each source
  const allFormats: string[] = await page.evaluate(() =>
    (window as unknown as { __harness: { getAllFormats: () => Array<{ id: string }> } }).__harness.getAllFormats().map((f) => f.id)
  );

  const pairs: Array<[string, string]> = [];
  for (const src of Object.keys(FM)) {
    if (!allFormats.includes(src)) continue;
    const targets: string[] = await page.evaluate(
      ({ s, fmKeys }) => {
        const h = (window as unknown as { __harness: { getGraph: () => { bestRoute: (s: string, t: string) => { edges: unknown[] } | null } } }).__harness.getGraph();
        const res: string[] = [];
        for (const tgt of fmKeys) {
          if (tgt === s) continue;
          const route = h.bestRoute(s, tgt);
          if (route && route.edges.length <= 2) {
            res.push(tgt);
          }
        }
        return res;
      },
      { s: src, fmKeys: Object.keys(FM).filter((k) => allFormats.includes(k)) }
    );
    for (const tgt of targets) {
      pairs.push([src, tgt]);
    }
  }

  console.log(`\n  CONVERSION TEST: ${pairs.length} pairs\n`);

  // Run conversions ONE BY ONE from Node side
  const results: Array<{
    source: string; target: string; ok: boolean;
    error?: string; size?: number; timeMs?: number;
  }> = [];

  for (let i = 0; i < pairs.length; i++) {
    const [src, tgt] = pairs[i];

    // Check if page is still alive
    const alive = await page.evaluate(() => true).catch(() => false);
    if (!alive) {
      console.log(`  [RECOVER] Page crashed, re-navigating...`);
      await ensureHarness(page);
    } else if (i > 0 && i % 50 === 0) {
      // Periodic reload to garbage collect WASM heaps and free memory
      console.log(`  [RELOAD] Periodically reloading harness to free memory...`);
      await ensureHarness(page);
    }

    const r = await runSingle(page, src, tgt);
    results.push({ source: src, target: tgt, ...r });

    const status = r.ok ? "PASS" : "FAIL";
    const detail = r.ok ? `${r.size} bytes ${r.timeMs}ms` : `${r.error} ${r.timeMs}ms`;
    console.log(`  ${status}  ${src.padEnd(8)} -> ${tgt.padEnd(8)}  ${detail}`);

    if (!r.ok && r.error) {
      const errStr = r.error.toLowerCase();
      if (
        errStr.includes("out of bounds") ||
        errStr.includes("memory") ||
        errStr.includes("oom") ||
        errStr.includes("allocation")
      ) {
        console.log(`  [RECOVER] Reloading harness to reset WASM memory after memory error: "${r.error}"...`);
        await ensureHarness(page);
      }
    }

    // Progress indicator every 100 conversions
    if ((i + 1) % 100 === 0) {
      const pass = results.filter((x) => x.ok).length;
      console.log(`  ... ${i + 1}/${pairs.length} (${pass} pass)\n`);
    }
  }

  // Print summary
  const passed = results.filter((r) => r.ok);
  const failed = results.filter((r) => !r.ok);

  console.log(`\n========================================`);
  console.log(`  RESULTS: ${passed.length} PASS / ${failed.length} FAIL / ${results.length} TOTAL`);
  console.log(`========================================\n`);

  if (failed.length > 0) {
    console.log("--- FAIL ---");
    for (const r of failed) {
      console.log(`  FAIL  ${r.source.padEnd(8)} -> ${r.target.padEnd(8)}  ${r.error}`);
    }
  }

  // Write report
  const reportPath = resolve(import.meta.dirname, "../conversion-results.txt");
  let report = `CONVERSION TEST RESULTS\n`;
  report += `${new Date().toISOString()}\n`;
  report += `${passed.length} PASS / ${failed.length} FAIL / ${results.length} TOTAL\n\n`;
  report += `=== PASS (${passed.length}) ===\n`;
  for (const r of passed) report += `PASS  ${r.source} -> ${r.target}  ${r.size} bytes  ${r.timeMs}ms\n`;
  report += `\n=== FAIL (${failed.length}) ===\n`;
  for (const r of failed) report += `FAIL  ${r.source} -> ${r.target}  ${r.error}\n`;
  writeFileSync(reportPath, report);
  console.log(`\nResults written to conversion-results.txt`);

  expect(results.length).toBeGreaterThan(0);
});
