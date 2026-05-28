import type { ConversionHandler, HandlerId } from "./types";
import { ConversionGraph } from "./graph";

let graph: ConversionGraph | null = null;
const handlers = new Map<HandlerId, ConversionHandler>();

export function getGraph(): ConversionGraph {
  if (!graph) {
    graph = new ConversionGraph();
    registerAllHandlerEdges();
  }
  return graph;
}

export function registerHandler(handler: ConversionHandler): void {
  if (handlers.has(handler.id)) return;
  handlers.set(handler.id, handler);
  if (graph) {
    graph.addHandler(handler.id, handler.edges);
  }
}

export function getHandler(handlerId: HandlerId): ConversionHandler | undefined {
  return handlers.get(handlerId);
}

export function getAllHandlers(): readonly ConversionHandler[] {
  return Array.from(handlers.values());
}

export function resetRegistry(): void {
  graph = null;
  handlers.clear();
}

function registerAllHandlerEdges(): void {
  registerHandler(builtinDataHandler);
  registerHandler(builtinDocumentHandler);
  registerHandler(officeEnvelopeHandler);
  registerHandler(builtinPdfHandler);
  registerHandler(builtinImageHandler);
  registerHandler(builtinMediaHandler);
  registerHandler(configHandler);
  registerHandler(imageMagickHandler);
  registerHandler(rawDecoderHandler); // must come after imageMagick; wins by lower edge cost
  registerHandler(archiveHandler);
  registerHandler(fontHandler);
  registerHandler(sqliteHandler);
  registerHandler(pandocHandler);
  registerHandler(epub2everythingHandler);
}

import { builtinDataHandler } from "@/lib/convert/handlers/builtinData";
import { builtinDocumentHandler } from "@/lib/convert/handlers/builtinDocument";
import { officeEnvelopeHandler } from "@/lib/convert/handlers/officeEnvelope";
import { builtinPdfHandler } from "@/lib/convert/handlers/builtinPdf";
import { builtinImageHandler } from "@/lib/convert/handlers/builtinImage";
import { builtinMediaHandler } from "@/lib/convert/handlers/builtinMedia";
import { configHandler } from "@/lib/convert/handlers/config";
import { imageMagickHandler } from "@/lib/convert/handlers/imageMagick";
import { rawDecoderHandler } from "@/lib/convert/handlers/rawDecoder";
import { archiveHandler } from "@/lib/convert/handlers/archive";
import { fontHandler } from "@/lib/convert/handlers/font";
import { sqliteHandler } from "@/lib/convert/handlers/sqlite";
import { pandocHandler } from "@/lib/convert/handlers/pandoc";
import { epub2everythingHandler } from "@/lib/convert/handlers/epub2everything";
