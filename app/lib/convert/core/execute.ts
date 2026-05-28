import type { ConversionRoute, ConvertOptions, HandlerInput, HandlerOutput } from "./types";
import type { FormatSpec } from "@/lib/convert/formats";
import { lookupFormat } from "@/lib/convert/formats";
import { getHandler } from "./registry";
import { yieldToMain } from "@/lib/compress/scheduler";
import { convertInWorker, shouldUseWorker } from "@/lib/convert/convertWorkerClient";

export async function executeRoute(
  file: File,
  route: ConversionRoute,
  source: FormatSpec,
  target: FormatSpec,
  options?: ConvertOptions,
  onProgress?: (ratio: number) => void,
): Promise<HandlerOutput> {
  if (route.edges.length === 0) {
    onProgress?.(0.05);
    const buf = await file.arrayBuffer();
    onProgress?.(1);
    return {
      blob: new Blob([buf], { type: source.mime }),
      filename: `${stripExt(file.name)}.${source.id}`,
      format: source,
    };
  }

  onProgress?.(0.02);
  await yieldToMain();

  const hopCount = route.edges.length;
  const progressPerHop = 0.9 / hopCount;

  let currentFile = file;
  let currentFormat = source;
  let lastOutput: HandlerOutput | null = null;

  for (let i = 0; i < hopCount; i++) {
    const edge = route.edges[i];
    const isLast = i === hopCount - 1;

    const hopTarget = isLast ? target : lookupFormat(edge.to);
    if (!hopTarget) {
      throw new Error(`Route error: format "${edge.to}" not found in registry`);
    }

    const handler = getHandler(edge.handlerId);
    if (!handler) {
      console.error("[executeRoute] handler not found:", edge.handlerId);
      throw new Error(`Route error: handler "${edge.handlerId}" not registered`);
    }

    console.log(
      "[executeRoute] hop",
      i + 1,
      "/",
      hopCount,
      "handler:",
      handler.id,
      "from:",
      currentFormat.id,
      "to:",
      hopTarget.id,
    );

    const hopStart = 0.05 + i * progressPerHop;
    const hopEnd = hopStart + progressPerHop;
    const hopProgress = (ratio: number) => {
      onProgress?.(hopStart + ratio * (hopEnd - hopStart));
    };

    const input: HandlerInput = {
      file: currentFile,
      source: currentFormat,
      target: hopTarget,
      options,
      onProgress: hopProgress,
    };

    if (shouldUseWorker(handler.id)) {
      try {
        hopProgress(0.05);
        const workerResult = await convertInWorker(
          handler.id,
          currentFile,
          currentFormat.id,
          currentFormat.mime,
          hopTarget.id,
          hopTarget.mime,
          options,
        );
        lastOutput = {
          blob: workerResult.blob,
          filename: workerResult.filename,
          format: hopTarget,
        };
        hopProgress(1);
      } catch (error) {
        console.warn(
          `[executeRoute] worker failed for "${handler.id}", falling back to main thread:`,
          error,
        );
        lastOutput = await handler.convert(input);
      }
    } else {
      lastOutput = await handler.convert(input);
    }

    if (!isLast) {
      currentFile = outputToFile(lastOutput);
      currentFormat = hopTarget;
    }

    await yieldToMain();
  }

  onProgress?.(1);
  return lastOutput!;
}

function stripExt(name: string): string {
  return name.replace(/\.[^/.]+$/, "");
}

function outputToFile(output: HandlerOutput): File {
  return new File([output.blob], output.filename, {
    type: output.format.mime,
  });
}
