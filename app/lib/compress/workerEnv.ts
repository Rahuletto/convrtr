export function inDedicatedWorker(): boolean {
  return (
    typeof globalThis !== "undefined" &&
    typeof (globalThis as DedicatedWorkerGlobalScope).importScripts ===
      "function"
  );
}
