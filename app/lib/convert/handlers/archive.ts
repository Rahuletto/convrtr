import type {
  ConversionHandler,
  ConversionEdge,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { stripExtension } from "@/lib/convert/dataConvert";

const ARCHIVE_IDS = ["zip", "gz", "tar"];

const edges: ConversionEdge[] = [];
for (const from of ARCHIVE_IDS) {
  for (const to of ARCHIVE_IDS) {
    if (from === to) continue;
    edges.push({ from, to, cost: 1.5, handlerId: "archive", lossless: true });
  }
}

function readEntries(unzipped: Record<string, Uint8Array>): { name: string; data: Uint8Array }[] {
  return Object.entries(unzipped)
    .filter(([name]) => !name.endsWith("/"))
    .map(([name, data]) => ({ name, data }));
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

    const sizeOctal = new TextDecoder().decode(header.slice(124, 136)).trim().split("").filter((c) => c !== String.fromCharCode(0)).join("");
    const size = parseInt(sizeOctal, 8) || 0;
    pos += 512;

    if (size > 0) {
      entries.push({ name, data: buf.slice(pos, pos + size) });
    }
    pos += Math.ceil(size / 512) * 512;
  }

  return entries;
}

export const archiveHandler: ConversionHandler = {
  id: "archive",
  label: "Archive",
  edges,

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    const { zipSync, unzipSync, gzipSync, gunzipSync } = await import("fflate");
    const bytes = new Uint8Array(await input.file.arrayBuffer());
    const base = stripExtension(input.file.name);

    if (input.source.id === "zip" && input.target.id === "gz") {
      const unzipped = unzipSync(bytes);
      const entries = readEntries(unzipped);
      const tarBytes = buildTarFile(entries);
      const gzipped = gzipSync(tarBytes);
      return {
        blob: new Blob([gzipped], { type: "application/gzip" }),
        filename: `${base}.tar.gz`,
        format: lookupFormat("gz")!,
      };
    }

    if (input.source.id === "zip" && input.target.id === "tar") {
      const unzipped = unzipSync(bytes);
      const entries = readEntries(unzipped);
      const tarBytes = buildTarFile(entries);
      return {
        blob: new Blob([tarBytes], { type: "application/x-tar" }),
        filename: `${base}.tar`,
        format: lookupFormat("tar")!,
      };
    }

    if (input.source.id === "gz" && input.target.id === "zip") {
      const decompressed = gunzipSync(bytes);
      const entries = parseTar(decompressed);
      const fileMap: Record<string, Uint8Array> = {};
      for (const entry of entries) fileMap[entry.name] = entry.data;
      const zipped = zipSync(fileMap);
      return {
        blob: new Blob([zipped], { type: "application/zip" }),
        filename: `${base}.zip`,
        format: lookupFormat("zip")!,
      };
    }

    if (input.source.id === "gz" && input.target.id === "tar") {
      const decompressed = gunzipSync(bytes);
      return {
        blob: new Blob([decompressed], { type: "application/x-tar" }),
        filename: `${base}.tar`,
        format: lookupFormat("tar")!,
      };
    }

    if (input.source.id === "tar" && input.target.id === "gz") {
      const gzipped = gzipSync(bytes);
      return {
        blob: new Blob([gzipped], { type: "application/gzip" }),
        filename: `${base}.tar.gz`,
        format: lookupFormat("gz")!,
      };
    }

    if (input.source.id === "tar" && input.target.id === "zip") {
      const entries = parseTar(bytes);
      const fileMap: Record<string, Uint8Array> = {};
      for (const entry of entries) fileMap[entry.name] = entry.data;
      const zipped = zipSync(fileMap);
      return {
        blob: new Blob([zipped], { type: "application/zip" }),
        filename: `${base}.zip`,
        format: lookupFormat("zip")!,
      };
    }

    throw new Error(`Archive handler: unsupported conversion ${input.source.id} -> ${input.target.id}`);
  },
};

export default archiveHandler;
