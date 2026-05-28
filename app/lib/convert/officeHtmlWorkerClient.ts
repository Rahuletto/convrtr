import type { FormatSpec } from "./formats";

export async function convertOfficeToHtml(file: File, source: FormatSpec): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());

  switch (source.id) {
    case "docx": {
      const { default: parse } = await import("./vendor/envelope/parseDOCX");
      return parse(bytes);
    }
    case "pptx": {
      const { default: parse } = await import("./vendor/envelope/parsePPTX");
      return parse(bytes);
    }
    case "xlsx": {
      const { default: parse } = await import("./vendor/envelope/parseXLSX");
      return parse(bytes);
    }
    case "odt": {
      const { parseODT } = await import("./vendor/envelope/parseODF");
      return parseODT(bytes);
    }
    case "odp": {
      const { parseODP } = await import("./vendor/envelope/parseODF");
      return parseODP(bytes);
    }
    case "ods": {
      const { parseODS } = await import("./vendor/envelope/parseODF");
      return parseODS(bytes);
    }
    default:
      throw new Error(`Unsupported office format: ${source.id}`);
  }
}
