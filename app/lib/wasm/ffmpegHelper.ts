/**
 * FFmpeg WASM loading helper.
 * Tries to fetch the local ffmpeg-core.wasm first.
 * If the local WASM is not available (e.g. on Cloudflare Pages due to 25MB file size limit),
 * it falls back to loading from unpkg CDN.
 */

export async function getFFmpegLoadOptions(baseOrigin?: string) {
  const origin =
    baseOrigin ??
    (typeof window !== "undefined"
      ? window.location.origin
      : typeof self !== "undefined" && self.location?.origin
        ? self.location.origin
        : "");

  const localCore = origin ? `${origin}/assets/ffmpeg/ffmpeg-core.js` : "/assets/ffmpeg/ffmpeg-core.js";
  const localWasm = origin ? `${origin}/assets/ffmpeg/ffmpeg-core.wasm` : "/assets/ffmpeg/ffmpeg-core.wasm";
  const localWorker = origin ? `${origin}/assets/ffmpeg/worker.js` : "/assets/ffmpeg/worker.js";

  if (!origin) {
    const cdnBase = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/esm";
    return {
      coreURL: `${cdnBase}/ffmpeg-core.js`,
      wasmURL: `${cdnBase}/ffmpeg-core.wasm`,
      classWorkerURL: "/assets/ffmpeg/worker.js",
    };
  }

  try {
    // Quick head request or fetch check to see if local WASM is deployed/available
    const res = await fetch(localWasm, { method: "HEAD" });
    const contentType = res.headers.get("content-type") || "";
    if (res.ok && !contentType.includes("text/html")) {
      return {
        coreURL: localCore,
        wasmURL: localWasm,
        classWorkerURL: localWorker,
      };
    }
  } catch (e) {
    console.warn("Local FFmpeg WASM check failed, using CDN fallback:", e);
  }

  // CDN fallback (matching the project dependency version)
  const cdnBase = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/esm";
  return {
    coreURL: `${cdnBase}/ffmpeg-core.js`,
    wasmURL: `${cdnBase}/ffmpeg-core.wasm`,
    classWorkerURL: localWorker,
  };
}
