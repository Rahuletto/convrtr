/**
 * Load jSquash WASM from /assets/wasm (centralized copy script).
 */

const WASM_BASE = "/assets/wasm";

export async function fetchWasmModule(name: string): Promise<WebAssembly.Module> {
  const url = `${WASM_BASE}/${name}`;
  if (typeof WebAssembly.compileStreaming === "function") {
    try {
      return await WebAssembly.compileStreaming(fetch(url));
    } catch (e) {
      console.warn("compileStreaming failed, falling back to arrayBuffer:", e);
    }
  }
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`WASM load failed: ${url} (${res.status})`);
  }
  return new WebAssembly.Module(await res.arrayBuffer());
}

function makeEnsure(
  importFn: () => Promise<unknown>,
  wasmName: string,
  customInit?: (exports: unknown, module: WebAssembly.Module) => Promise<void>,
): () => Promise<void> {
  let initPromise: Promise<void> | null = null;
  return () => {
    initPromise ??= (async () => {
      const exports = await importFn();
      const module = await fetchWasmModule(wasmName);
      if (customInit) {
        await customInit(exports, module);
      } else {
        await (exports as { init: (m: WebAssembly.Module) => Promise<void> }).init(module);
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
    return initPromise;
  };
}

export const ensureJpegEnc = makeEnsure(() => import("@jsquash/jpeg/encode"), "mozjpeg_enc.wasm");
export const ensureJpegDec = makeEnsure(() => import("@jsquash/jpeg/decode"), "mozjpeg_dec.wasm");
export const ensurePngEnc = makeEnsure(() => import("@jsquash/png/encode"), "squoosh_png_bg.wasm");
export const ensurePngDec = makeEnsure(() => import("@jsquash/png/decode"), "squoosh_png_bg.wasm");
export const ensureOxipng = makeEnsure(() => import("@jsquash/oxipng"), "squoosh_oxipng_bg.wasm");
export const ensureWebpDec = makeEnsure(() => import("@jsquash/webp/decode"), "webp_dec.wasm");
export const ensureAvifDec = makeEnsure(() => import("@jsquash/avif/decode"), "avif_dec.wasm");
export const ensureJxlDec = makeEnsure(() => import("@jsquash/jxl/decode"), "jxl_dec.wasm");

export const ensureResize = makeEnsure(
  () => import("@jsquash/resize"),
  "squoosh_resize_bg.wasm",
  async (exports, module) => {
    await exports.initResize(module);
  },
);

export const ensureMagicKernel = makeEnsure(
  () => import("@jsquash/resize"),
  "jsquash_magic_kernel_bg.wasm",
  async (exports, module) => {
    await exports.initMagicKernel({ module_or_path: module });
  },
);

let webpEncInit: Promise<void> | null = null;
export function ensureWebpEnc(): Promise<void> {
  webpEncInit ??= (async () => {
    const { simd } = await import("wasm-feature-detect");
    const { init } = await import("@jsquash/webp/encode");
    const name = (await simd()) ? "webp_enc_simd.wasm" : "webp_enc.wasm";
    await init(await fetchWasmModule(name));
  })().catch((err) => {
    webpEncInit = null;
    throw err;
  });
  return webpEncInit;
}

let avifEncInit: Promise<void> | null = null;
export function ensureAvifEnc(): Promise<void> {
  avifEncInit ??= (async () => {
    const { threads } = await import("wasm-feature-detect");
    const { init } = await import("@jsquash/avif/encode");
    const useMt = await threads();
    const name = useMt ? "avif_enc_mt.wasm" : "avif_enc.wasm";
    await init(await fetchWasmModule(name));
  })().catch((err) => {
    avifEncInit = null;
    throw err;
  });
  return avifEncInit;
}

let jxlEncInit: Promise<void> | null = null;
export function ensureJxlEnc(): Promise<void> {
  jxlEncInit ??= (async () => {
    const { simd, threads } = await import("wasm-feature-detect");
    const { init } = await import("@jsquash/jxl/encode");
    const useMt = await threads();
    let name = "jxl_enc.wasm";
    if (useMt) {
      name = (await simd()) ? "jxl_enc_mt_simd.wasm" : "jxl_enc_mt.wasm";
    }
    await init(await fetchWasmModule(name));
  })().catch((err) => {
    jxlEncInit = null;
    throw err;
  });
  return jxlEncInit;
}
