/**
 * SVG → raster via @resvg/resvg-wasm (no canvas paint).
 */

import type { RasterIR } from "@/lib/convert/ir";
import { fetchWasmModule } from "@/lib/wasm/jsquash";
import { resizeImageData } from "@/lib/wasm/raster";

let resvgInit: Promise<void> | null = null;

export function ensureResvg(): Promise<void> {
  resvgInit ??= (async () => {
    const { initWasm } = await import("@resvg/resvg-wasm");
    await initWasm(await fetchWasmModule("resvg_bg.wasm"));
  })().catch((err) => {
    resvgInit = null;
    throw err;
  });
  return resvgInit;
}

export interface RasterizeSvgOptions {
  width?: number;
  height?: number;
  fallbackSize?: number;
}

export async function rasterizeSvgToRaster(
  svg: string,
  options: RasterizeSvgOptions = {},
): Promise<RasterIR> {
  await ensureResvg();
  const { Resvg } = await import("@resvg/resvg-wasm");
  const fallback = options.fallbackSize ?? 1024;
  const targetW = options.width ?? fallback;
  const targetH = options.height;

  const fitTo = targetH
    ? { mode: "height" as const, value: targetH }
    : { mode: "width" as const, value: targetW };

  const resvg = new Resvg(svg, {
    fitTo,
    font: { loadSystemFonts: false },
  });

  try {
    const rendered = resvg.render();
    try {
      let width = rendered.width;
      let height = rendered.height;
      let data = new Uint8ClampedArray(rendered.pixels);

      if (
        options.width &&
        options.height &&
        (width !== options.width || height !== options.height)
      ) {
        const resized = await resizeImageData(
          new ImageData(data, width, height),
          options.width,
          options.height,
        );
        width = resized.width;
        height = resized.height;
        data = resized.data;
      }

      return { kind: "raster", width, height, data };
    } finally {
      rendered.free();
    }
  } finally {
    resvg.free();
  }
}
