import parseDOCX from "../vendor/envelope/parseDOCX";
import parsePPTX from "../vendor/envelope/parsePPTX";
import parseXLSX from "../vendor/envelope/parseXLSX";
import { parseODP, parseODS, parseODT } from "../vendor/envelope/parseODF";

type OfficeParser = (bytes: Uint8Array) => Promise<string>;

interface OfficeHtmlWorkerRequest {
  id: number;
  sourceId: string;
  bytes: ArrayBuffer;
}

const parsers: Record<string, OfficeParser> = {
  docx: parseDOCX,
  pptx: parsePPTX,
  xlsx: parseXLSX,
  odt: parseODT,
  odp: parseODP,
  ods: parseODS,
};

self.addEventListener("message", async (event: MessageEvent<OfficeHtmlWorkerRequest>) => {
  const { id, sourceId, bytes } = event.data;

  try {
    const parser = parsers[sourceId];
    if (!parser) throw new Error(`Unsupported office format: ${sourceId}`);

    const html = await parser(new Uint8Array(bytes));
    self.postMessage({ id, ok: true, html });
  } catch (error) {
    self.postMessage({
      id,
      ok: false,
      error: error instanceof Error ? error.message : "Office conversion failed",
    });
  }
});
