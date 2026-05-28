/**
 * Load jSquash WASM from /assets/wasm (see package.json postinstall).
 * Must pass WebAssembly.Module — passing fetch Response makes Emscripten
 * load from node_modules via file:// and fail in the browser.
 */

const WASM_BASE = "/assets/wasm";

export async function fetchWasmModule(name: string): Promise<WebAssembly.Module> {
  const url = `${WASM_BASE}/${name}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`WASM load failed: ${url} (${res.status})`);
  }
  return new WebAssembly.Module(await res.arrayBuffer());
}

function isCloudflareWorker(): boolean {
  return (globalThis as { caches?: { default?: unknown } }).caches?.default !== undefined;
}

function isNode(): boolean {
  return typeof process !== "undefined" && process.release?.name === "node";
}

let jpegEncInit: Promise<void> | null = null;
export function ensureJpegEnc(): Promise<void> {
  jpegEncInit ??= (async () => {
    const { init } = await import("@jsquash/jpeg/encode");
    await init(await fetchWasmModule("mozjpeg_enc.wasm"));
  })();
  return jpegEncInit;
}

let jpegDecInit: Promise<void> | null = null;
export function ensureJpegDec(): Promise<void> {
  jpegDecInit ??= (async () => {
    const { init } = await import("@jsquash/jpeg/decode");
    await init(await fetchWasmModule("mozjpeg_dec.wasm"));
  })();
  return jpegDecInit;
}

let pngEncInit: Promise<void> | null = null;
export function ensurePngEnc(): Promise<void> {
  pngEncInit ??= (async () => {
    const { init } = await import("@jsquash/png/encode");
    await init(await fetchWasmModule("squoosh_png_bg.wasm"));
  })();
  return pngEncInit;
}

let pngDecInit: Promise<void> | null = null;
export function ensurePngDec(): Promise<void> {
  pngDecInit ??= (async () => {
    const { init } = await import("@jsquash/png/decode");
    await init(await fetchWasmModule("squoosh_png_bg.wasm"));
  })();
  return pngDecInit;
}

let oxipngInit: Promise<void> | null = null;
export function ensureOxipng(): Promise<void> {
  oxipngInit ??= (async () => {
    const { init } = await import("@jsquash/oxipng");
    await init(await fetchWasmModule("squoosh_oxipng_bg.wasm"));
  })();
  return oxipngInit;
}

let webpEncInit: Promise<void> | null = null;
export function ensureWebpEnc(): Promise<void> {
  webpEncInit ??= (async () => {
    const { simd } = await import("wasm-feature-detect");
    const { init } = await import("@jsquash/webp/encode");
    const name = (await simd()) ? "webp_enc_simd.wasm" : "webp_enc.wasm";
    await init(await fetchWasmModule(name));
  })();
  return webpEncInit;
}

let webpDecInit: Promise<void> | null = null;
export function ensureWebpDec(): Promise<void> {
  webpDecInit ??= (async () => {
    const { init } = await import("@jsquash/webp/decode");
    await init(await fetchWasmModule("webp_dec.wasm"));
  })();
  return webpDecInit;
}

let avifEncInit: Promise<void> | null = null;
export function ensureAvifEnc(): Promise<void> {
  avifEncInit ??= (async () => {
    const { threads } = await import("wasm-feature-detect");
    const { init } = await import("@jsquash/avif/encode");
    const useMt = !isNode() && !isCloudflareWorker() && (await threads());
    const name = useMt ? "avif_enc_mt.wasm" : "avif_enc.wasm";
    await init(await fetchWasmModule(name));
  })();
  return avifEncInit;
}

let avifDecInit: Promise<void> | null = null;
export function ensureAvifDec(): Promise<void> {
  avifDecInit ??= (async () => {
    const { init } = await import("@jsquash/avif/decode");
    await init(await fetchWasmModule("avif_dec.wasm"));
  })();
  return avifDecInit;
}

let jxlEncInit: Promise<void> | null = null;
export function ensureJxlEnc(): Promise<void> {
  jxlEncInit ??= (async () => {
    const { simd, threads } = await import("wasm-feature-detect");
    const { init } = await import("@jsquash/jxl/encode");
    const useMt = !isNode() && !isCloudflareWorker() && (await threads());
    let name = "jxl_enc.wasm";
    if (useMt) {
      name = (await simd()) ? "jxl_enc_mt_simd.wasm" : "jxl_enc_mt.wasm";
    }
    await init(await fetchWasmModule(name));
  })();
  return jxlEncInit;
}

let jxlDecInit: Promise<void> | null = null;
export function ensureJxlDec(): Promise<void> {
  jxlDecInit ??= (async () => {
    const { init } = await import("@jsquash/jxl/decode");
    await init(await fetchWasmModule("jxl_dec.wasm"));
  })();
  return jxlDecInit;
}

let resizeInit: Promise<void> | null = null;
export function ensureResize(): Promise<void> {
  resizeInit ??= (async () => {
    const { initResize } = await import("@jsquash/resize");
    await initResize(await fetchWasmModule("squoosh_resize_bg.wasm"));
  })();
  return resizeInit;
}

let magicKernelInit: Promise<void> | null = null;
export function ensureMagicKernel(): Promise<void> {
  magicKernelInit ??= (async () => {
    const { initMagicKernel } = await import("@jsquash/resize");
    const wasm = await fetchWasmModule("jsquash_magic_kernel_bg.wasm");
    await initMagicKernel({ module_or_path: wasm });
  })();
  return magicKernelInit;
}
