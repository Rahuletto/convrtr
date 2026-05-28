import { gzipSync, unzipSync } from "fflate";
import { pickSmallestOrOriginal } from "@/lib/compress/budget";
import { yieldToMain } from "@/lib/compress/scheduler";

type SvgoOptimize = (input: string, config?: SvgoConfig) => { data: string };

interface SvgoConfig {
  path?: string;
  multipass?: boolean;
  js2svg?: { pretty?: boolean };
  plugins?: unknown[];
}

let optimizeFn: SvgoOptimize | null = null;

async function getOptimize(): Promise<SvgoOptimize> {
  if (!optimizeFn) {
    const mod = await import("svgo/browser");
    optimizeFn = mod.optimize as SvgoOptimize;
  }
  return optimizeFn;
}

function floatPrecisionForScale(scale: number): number {
  if (scale >= 0.9) return 3;
  if (scale >= 0.75) return 2;
  if (scale >= 0.5) return 1;
  return 0;
}

function svgoConfig(fileName: string, scale: number): SvgoConfig {
  const floatPrecision = floatPrecisionForScale(scale);
  const aggressive = scale < 0.55;

  return {
    path: fileName,
    multipass: true,
    js2svg: { pretty: false },
    plugins: [
      {
        name: "preset-default",
        params: {
          floatPrecision,
          overrides: {
            cleanupIds: aggressive ? undefined : false,
            mergePaths: aggressive ? { force: true, floatPrecision } : { floatPrecision },
            convertPathData: { floatPrecision },
            convertTransform: { floatPrecision },
            cleanupNumericValues: { floatPrecision },
          },
        },
      },
    ],
  };
}

async function readSvgSource(file: File): Promise<{ markup: string; preferSvgz: boolean }> {
  const preferSvgz = file.name.toLowerCase().endsWith(".svgz");
  if (preferSvgz) {
    const raw = new Uint8Array(await file.arrayBuffer());
    const markup = new TextDecoder().decode(unzipSync(raw));
    return { markup, preferSvgz: true };
  }
  return { markup: await file.text(), preferSvgz: false };
}

export async function compressSvg(
  file: File,
  scale: number,
  onProgress?: (ratio: number) => void,
): Promise<Blob> {
  onProgress?.(0.1);
  await yieldToMain();

  const originalBytes = await file.arrayBuffer();
  const original = new Blob([originalBytes], {
    type: file.type || "image/svg+xml",
  });

  const { markup, preferSvgz } = await readSvgSource(file);
  onProgress?.(0.35);
  await yieldToMain();

  const baseName = file.name.replace(/\.svgz$/i, ".svg");
  let optimized: string;
  try {
    const optimize = await getOptimize();
    optimized = optimize(markup, svgoConfig(baseName, scale)).data;
  } catch {
    return original;
  }

  onProgress?.(0.7);
  await yieldToMain();

  const svgBytes = new TextEncoder().encode(optimized);
  const svgBlob = new Blob([svgBytes], { type: "image/svg+xml" });

  const candidates: Blob[] = [svgBlob];
  if (preferSvgz) {
    const gz = gzipSync(svgBytes, { level: 9 });
    candidates.push(new Blob([gz], { type: "image/svg+xml" }));
  }

  onProgress?.(1);
  return pickSmallestOrOriginal(candidates, original);
}
