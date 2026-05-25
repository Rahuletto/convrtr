/**
 * Intermediate Representations (IRs).
 */

export interface RasterIR {
  kind: "raster";
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface VectorIR {
  kind: "vector";
  svg: string;
  width?: number;
  height?: number;
}

export interface TextIR {
  kind: "text";
  content: string;
}

export interface TabularIR {
  kind: "tabular";
  rows: string[][];
}

export interface DataIR {
  kind: "data";
  value: unknown;
}

export interface BytesIR {
  kind: "bytes";
  bytes: Uint8Array;
  mime: string;
}

export type IR =
  | RasterIR
  | VectorIR
  | TextIR
  | TabularIR
  | DataIR
  | BytesIR;

export function rasterFromImageData(img: ImageData): RasterIR {
  return {
    kind: "raster",
    width: img.width,
    height: img.height,
    data: img.data,
  };
}

export function rasterToImageData(r: RasterIR): ImageData {
  return new ImageData(
    r.data as unknown as Uint8ClampedArray<ArrayBuffer>,
    r.width,
    r.height,
  );
}
