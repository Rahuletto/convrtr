
import type { FormatSpec } from "@/lib/convert/formats";


export type FormatId = string;

export type HandlerId = string;


export interface ConversionInput {
  file: File;
  source: FormatSpec;
  target: FormatSpec;
  options?: ConvertOptions;
}

export interface ConversionOutput {
  blob: Blob;
  filename: string;
  format: FormatSpec;
}

export interface ConvertOptions {
  quality?: number;
  bitrate?: string;
  resolution?: string;
}

export type ConvertProgressFn = (ratio: number) => void;


export interface ConversionEdge {
  from: FormatId;
  to: FormatId;
  cost: number;
  handlerId: HandlerId;
  lossless: boolean;
}


export interface HandlerInput {
  file: File;
  source: FormatSpec;
  target: FormatSpec;
  options?: ConvertOptions;
  onProgress?: ConvertProgressFn;
}

export interface HandlerOutput {
  blob: Blob;
  filename: string;
  format: FormatSpec;
}

export interface ConversionHandler {
  id: HandlerId;
  label: string;
  edges: readonly ConversionEdge[];
  convert(input: HandlerInput): Promise<HandlerOutput>;
}


export interface WorkerConvertRequest {
  id: string;
  sourceId: FormatId;
  targetId: FormatId;
  filename: string;
  bytes: ArrayBuffer;
  options?: ConvertOptions;
}

export interface WorkerConvertSuccess {
  id: string;
  ok: true;
  filename: string;
  mime: string;
  bytes: ArrayBuffer;
}

export interface WorkerConvertFailure {
  id: string;
  ok: false;
  error: string;
}

export type WorkerConvertResponse =
  | WorkerConvertSuccess
  | WorkerConvertFailure;


export interface ConversionRoute {
  edges: ConversionEdge[];
  totalCost: number;
}
