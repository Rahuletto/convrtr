import { warmupCompressPipelineWorker } from "@/lib/compress/compressPipelineWorkerClient";

let started = false;

export function warmupCompressPipeline(): void {
  if (started) return;
  started = true;

  warmupCompressPipelineWorker();
}
