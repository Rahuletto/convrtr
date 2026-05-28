/** Output blobs kept out of React state to avoid re-render cost on large buffers. */
export interface StoredCompressOutput {
  blob: Blob;
  filename: string;
}

const outputs = new Map<number, StoredCompressOutput>();

export function storeCompressOutput(index: number, blob: Blob, filename: string): void {
  outputs.set(index, { blob, filename });
}

export function getCompressOutput(index: number): StoredCompressOutput | undefined {
  return outputs.get(index);
}

export function clearCompressOutputs(): void {
  outputs.clear();
}
