import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { initWasm, Resvg } from "@resvg/resvg-wasm";

async function main() {
  const wasmPath = join(import.meta.dirname, "..", "node_modules", "@resvg/resvg-wasm", "index_bg.wasm");
  const wasmBuffer = readFileSync(wasmPath);
  await initWasm(wasmBuffer);

  const svgPath = join(import.meta.dirname, "..", "assets", "favicon.svg");
  let svgString = readFileSync(svgPath, "utf8");

  // resvg-wasm does not support modern CSS color space functions like color(display-p3 ...).
  // We strip it from the style attribute so resvg correctly parses the standard HEX color (#E9E9DE).
  svgString = svgString.replace(/fill:color\(display-p3[^)]+\);?/g, "");

  // Render 512x512
  const resvg512 = new Resvg(svgString, {
    fitTo: {
      mode: "width",
      value: 512,
    },
  });
  const pngData512 = resvg512.render();
  writeFileSync(join(import.meta.dirname, "..", "assets", "pwa", "logo-512.png"), pngData512.asPng());
  console.log("Rendered logo-512.png");

  // Render 192x192
  const resvg192 = new Resvg(svgString, {
    fitTo: {
      mode: "width",
      value: 192,
    },
  });
  const pngData192 = resvg192.render();
  writeFileSync(join(import.meta.dirname, "..", "assets", "pwa", "logo-192.png"), pngData192.asPng());
  console.log("Rendered logo-192.png");

  // Render 4096x4096 for logo.png
  const resvg4096 = new Resvg(svgString, {
    fitTo: {
      mode: "width",
      value: 4096,
    },
  });
  const pngData4096 = resvg4096.render();
  writeFileSync(join(import.meta.dirname, "..", "assets", "pwa", "logo.png"), pngData4096.asPng());
  console.log("Rendered logo.png");
}

main().catch(console.error);
