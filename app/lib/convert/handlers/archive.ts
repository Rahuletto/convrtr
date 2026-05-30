import type {
  ConversionHandler,
  ConversionEdge,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { stripExtension } from "@/lib/convert/dataConvert";
import { mapProgressRange, reportIndexProgress, type ProgressReporter } from "@/lib/convert/progress";

const ARCHIVE_FORMATS = ["zip", "tar", "gz", "bz2", "xz", "lzma", "7z", "rar", "iso", "cab", "zst"];

const WRITE_TARGETS = new Set(["zip", "tar", "gz", "zst"]);

const edges: ConversionEdge[] = [];

for (const from of ARCHIVE_FORMATS) {
  for (const to of WRITE_TARGETS) {
    if (from === to) continue;
    edges.push({
      from,
      to,
      cost: from === "tar" || to === "tar" ? 1.5 : 2.5,
      handlerId: "archive",
      lossless: true,
    });
  }
}

function toBlobPart(data: Uint8Array): ArrayBuffer {
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
}

function buildTarFile(entries: { name: string; data: Uint8Array }[]): Uint8Array {
  const blocks: Uint8Array[] = [];
  let totalSize = 0;

  for (const entry of entries) {
    const header = new Uint8Array(512);
    const nameBytes = new TextEncoder().encode(entry.name);
    header.set(nameBytes.slice(0, 100));

    const size = entry.data.length;
    const sizeStr = size.toString(8).padStart(11, "0");
    header.set(new TextEncoder().encode(sizeStr), 124);

    header[156] = 0x30;
    header[157] = 0x30;
    header[158] = 0x30;
    header[159] = 0x30;

    const checksum = Array.from(header).reduce((s, b) => s + b, 0);
    const chkStr = checksum.toString(8).padStart(6, "0");
    header.set(new TextEncoder().encode(chkStr), 148);
    header[148 + 6] = 0x20;

    blocks.push(header);
    totalSize += 512;

    const paddedSize = Math.ceil(size / 512) * 512;
    const padded = new Uint8Array(paddedSize);
    padded.set(entry.data);
    blocks.push(padded);
    totalSize += paddedSize;
  }

  const endBlock = new Uint8Array(1024);
  blocks.push(endBlock);
  totalSize += 1024;

  const result = new Uint8Array(totalSize);
  let offset = 0;
  for (const block of blocks) {
    result.set(block, offset);
    offset += block.length;
  }
  return result;
}

function parseTar(buf: Uint8Array): { name: string; data: Uint8Array }[] {
  const entries: { name: string; data: Uint8Array }[] = [];
  let pos = 0;

  while (pos + 512 <= buf.length) {
    const header = buf.slice(pos, pos + 512);
    const nameBytes = header.slice(0, 100);
    let nameEnd = 0;
    while (nameEnd < 100 && nameBytes[nameEnd] !== 0) nameEnd++;
    if (nameEnd === 0) break;
    const name = new TextDecoder().decode(nameBytes.slice(0, nameEnd));

    const sizeOctal = new TextDecoder()
      .decode(header.slice(124, 136))
      .trim()
      .split("")
      .filter((c) => c !== String.fromCharCode(0))
      .join("");
    const size = parseInt(sizeOctal, 8) || 0;
    pos += 512;

    if (size > 0) {
      entries.push({ name, data: buf.slice(pos, pos + size) });
    }
    pos += Math.ceil(size / 512) * 512;
  }

  return entries;
}

async function extractWithLibarchive(
  file: File,
  onProgress?: ProgressReporter,
): Promise<{ name: string; data: Uint8Array }[]> {
  const { Archive } = await import("libarchive.js");

  Archive.init({
    getWorker: () =>
      new Worker(new URL("/assets/libarchive-worker.js", self.location.origin), { type: "module" }),
  });

  const arc = await Archive.open(file);
  try {
    const fileTree = await arc.extractFiles();
    const result: { name: string; data: Uint8Array }[] = [];

    function walk(node: Record<string, unknown>, prefix: string) {
      for (const [key, value] of Object.entries(node)) {
        if (value === null) continue;
        if (value instanceof File) {
          result.push({ name: `${prefix}${key}`, _file: value } as {
            name: string;
            data: Uint8Array;
            _file: File;
          });
        } else if (typeof value === "object" && value !== null) {
          walk(value as Record<string, unknown>, `${prefix}${key}/`);
        }
      }
    }
    walk(fileTree as Record<string, unknown>, "");

    const loaded: { name: string; data: Uint8Array }[] = [];
    for (let i = 0; i < result.length; i++) {
      const entry = result[i];
      const file = (entry as unknown as { _file: File })._file;
      const buf = new Uint8Array(await file.arrayBuffer());
      loaded.push({ name: entry.name, data: buf });
      reportIndexProgress(onProgress, i, result.length);
    }

    return loaded;
  } finally {
    await arc.close();
  }
}

async function extractEntries(
  sourceId: string,
  bytes: Uint8Array,
  baseName: string,
  onProgress?: ProgressReporter,
): Promise<{ name: string; data: Uint8Array }[]> {
  if (sourceId === "zip") {
    const { unzipSync } = await import("fflate");
    const unzipped = unzipSync(bytes);
    const entries = Object.entries(unzipped)
      .filter(([name]) => !name.endsWith("/"))
      .map(([name, data]) => ({ name, data }));
    reportIndexProgress(onProgress, entries.length - 1, entries.length || 1);
    return entries;
  }

  if (sourceId === "gz") {
    const { gunzipSync } = await import("fflate");
    const decompressed = gunzipSync(bytes);
    const tarEntries = parseTar(decompressed);
    if (tarEntries.length > 0) {
      return tarEntries;
    }
    return [{ name: baseName || "data", data: decompressed }];
  }

  if (sourceId === "tar") {
    return parseTar(bytes);
  }

  const blob = new Blob([toBlobPart(bytes)]);
  const file = new File([blob], `archive.${sourceId}`, { type: "application/octet-stream" });
  return await extractWithLibarchive(file, onProgress);
}

async function encodeToTarget(
  targetId: string,
  entries: { name: string; data: Uint8Array }[],
  baseName: string,
): Promise<{ blob: Blob; filename: string; mime: string }> {
  if (targetId === "zip") {
    const { zipSync } = await import("fflate");
    const fileMap: Record<string, Uint8Array> = {};
    for (const entry of entries) fileMap[entry.name] = entry.data;
    const zipped = zipSync(fileMap);
    return {
      blob: new Blob([toBlobPart(zipped)], { type: "application/zip" }),
      filename: `${baseName}.zip`,
      mime: "application/zip",
    };
  }

  if (targetId === "tar") {
    const tarBytes = buildTarFile(entries);
    return {
      blob: new Blob([toBlobPart(tarBytes)], { type: "application/x-tar" }),
      filename: `${baseName}.tar`,
      mime: "application/x-tar",
    };
  }

  if (targetId === "gz") {
    const { gzipSync } = await import("fflate");
    const tarBytes = buildTarFile(entries);
    const gzipped = gzipSync(tarBytes);
    return {
      blob: new Blob([toBlobPart(gzipped)], { type: "application/gzip" }),
      filename: `${baseName}.tar.gz`,
      mime: "application/gzip",
    };
  }

  if (targetId === "zst") {
    const { compress } = await import("zstdify");
    const tarBytes = buildTarFile(entries);
    const compressed = compress(tarBytes);
    return {
      blob: new Blob([toBlobPart(compressed)], { type: "application/zstd" }),
      filename: `${baseName}.tar.zst`,
      mime: "application/zstd",
    };
  }

  throw new Error(`Archive handler: unsupported target "${targetId}"`);
}

export const archiveHandler: ConversionHandler = {
  id: "archive",
  label: "Archive",
  edges,

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    const { onProgress } = input;
    const bytes = new Uint8Array(await input.file.arrayBuffer());
    const base = stripExtension(input.file.name);

    const fastPath = getFastPath(input.source.id, input.target.id);
    if (fastPath) {
      return fastPath(bytes, base);
    }

    const entries = await extractEntries(
      input.source.id,
      bytes,
      base,
      mapProgressRange(onProgress, { start: 0, end: 1 }),
    );
    if (entries.length === 0) {
      throw new Error("Archive is empty or could not be read");
    }

    const result = await encodeToTarget(input.target.id, entries, base);
    const format = lookupFormat(input.target.id)!;

    return {
      blob: result.blob,
      filename: result.filename,
      format,
    };
  },
};

function getFastPath(
  sourceId: string,
  targetId: string,
): ((bytes: Uint8Array, base: string) => Promise<HandlerOutput>) | null {
  if (sourceId === "zip" && targetId === "tar") {
    return async (bytes, base) => {
      const { unzipSync } = await import("fflate");
      const entries = Object.entries(unzipSync(bytes))
        .filter(([n]) => !n.endsWith("/"))
        .map(([n, d]) => ({ name: n, data: d }));
      const tarBytes = buildTarFile(entries);
      return {
        blob: new Blob([toBlobPart(tarBytes)], { type: "application/x-tar" }),
        filename: `${base}.tar`,
        format: lookupFormat("tar")!,
      };
    };
  }

  if (sourceId === "zip" && targetId === "gz") {
    return async (bytes, base) => {
      const { unzipSync, gzipSync } = await import("fflate");
      const entries = Object.entries(unzipSync(bytes))
        .filter(([n]) => !n.endsWith("/"))
        .map(([n, d]) => ({ name: n, data: d }));
      const tarBytes = buildTarFile(entries);
      const gzipped = gzipSync(tarBytes);
      return {
        blob: new Blob([toBlobPart(gzipped)], { type: "application/gzip" }),
        filename: `${base}.tar.gz`,
        format: lookupFormat("gz")!,
      };
    };
  }

  if (sourceId === "tar" && targetId === "gz") {
    return async (bytes, base) => {
      const { gzipSync } = await import("fflate");
      const gzipped = gzipSync(bytes);
      return {
        blob: new Blob([toBlobPart(gzipped)], { type: "application/gzip" }),
        filename: `${base}.tar.gz`,
        format: lookupFormat("gz")!,
      };
    };
  }

  if (sourceId === "tar" && targetId === "zip") {
    return async (bytes, base) => {
      const { zipSync } = await import("fflate");
      const entries = parseTar(bytes);
      const fileMap: Record<string, Uint8Array> = {};
      for (const entry of entries) fileMap[entry.name] = entry.data;
      const zipped = zipSync(fileMap);
      return {
        blob: new Blob([toBlobPart(zipped)], { type: "application/zip" }),
        filename: `${base}.zip`,
        format: lookupFormat("zip")!,
      };
    };
  }

  if (sourceId === "gz" && targetId === "zip") {
    return async (bytes, base) => {
      const { gunzipSync, zipSync } = await import("fflate");
      const decompressed = gunzipSync(bytes);
      const entries = parseTar(decompressed);
      const fileMap: Record<string, Uint8Array> = {};
      for (const entry of entries) fileMap[entry.name] = entry.data;
      const zipped = zipSync(fileMap);
      return {
        blob: new Blob([toBlobPart(zipped)], { type: "application/zip" }),
        filename: `${base}.zip`,
        format: lookupFormat("zip")!,
      };
    };
  }

  if (sourceId === "gz" && targetId === "tar") {
    return async (bytes, base) => {
      const { gunzipSync } = await import("fflate");
      const decompressed = gunzipSync(bytes);
      return {
        blob: new Blob([toBlobPart(decompressed)], { type: "application/x-tar" }),
        filename: `${base}.tar`,
        format: lookupFormat("tar")!,
      };
    };
  }

  return null;
}

export default archiveHandler;
