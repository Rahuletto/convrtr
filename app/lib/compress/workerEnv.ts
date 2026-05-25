/** True when running inside a dedicated worker (not the window main thread). */
export function inDedicatedWorker(): boolean {
  return (
    typeof globalThis !== "undefined" &&
    typeof (globalThis as DedicatedWorkerGlobalScope).importScripts ===
      "function"
  );
}
