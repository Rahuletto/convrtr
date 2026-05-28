export function inDedicatedWorker(): boolean {
  return (
    typeof globalThis !== "undefined" &&
    typeof (globalThis as DedicatedWorkerGlobalScope).importScripts === "function"
  );
}

/** Top-level compress pipeline worker (may spawn encode sub-workers). */
export function inCompressPipelineWorker(): boolean {
  return inDedicatedWorker() && self.name === "convrtr-compress-pipeline";
}
