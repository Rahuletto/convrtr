import type {
  ConversionHandler,
  ConversionEdge,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { stripExtension } from "@/lib/convert/dataConvert";

const PANDOC_FROM = [
  "md",
  "html",
  "docx",
  "odt",
  "epub",
  "rst",
  "latex",
  "tex",
  "asciidoc",
  "adoc",
  "org",
  "fb2",
  "ipynb",
  "csv",
  "tsv",
  "textile",
  "mediawiki",
  "dokuwiki",
  "jira",
];

const PANDOC_TO = [
  "html",
  "md",
  "docx",
  "odt",
  "epub",
  "rtf",
  "txt",
  "pptx",
  "latex",
  "tex",
  "rst",
  "asciidoc",
  "adoc",
  "org",
  "mediawiki",
];

const edges: ConversionEdge[] = [];
for (const from of PANDOC_FROM) {
  for (const to of PANDOC_TO) {
    if (from === to) continue;
    const fromFmt = from === "md" ? "markdown" : from === "txt" ? "plain" : from;
    const toFmt = to === "md" ? "markdown" : to === "txt" ? "plain" : to;
    if (fromFmt === toFmt) continue;
    edges.push({ from, to, cost: 2.0, handlerId: "pandoc", lossless: false });
  }
}

let pandocReady: Promise<void> | null = null;
let pandocConvertInstance: unknown = null;

async function ensurePandoc() {
  if (pandocReady) return pandocReady;
  pandocReady = (async () => {
    // Determine the environment's origin to resolve the local WASM path
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : typeof self !== "undefined" && self.location?.origin
          ? self.location.origin
          : "";

    const localWasm = origin ? `${origin}/assets/pandoc-xf29exp5.wasm` : "/assets/pandoc-xf29exp5.wasm";
    const cdnWasm = "https://unpkg.com/pandoc-wasm@1.0.1/src/pandoc.wasm";

    let wasmBuffer: ArrayBuffer | null = null;

    if (origin) {
      try {
        const res = await fetch(localWasm, { method: "HEAD" });
        const contentType = res.headers.get("content-type") || "";
        if (res.ok && !contentType.includes("text/html")) {
          const fetchRes = await fetch(localWasm);
          wasmBuffer = await fetchRes.arrayBuffer();
        }
      } catch (e) {
        console.warn("[pandoc] Local WASM fetch HEAD check failed, will try CDN fallback:", e);
      }
    }

    if (!wasmBuffer) {
      console.log("[pandoc] Loading pandoc.wasm from CDN:", cdnWasm);
      const res = await fetch(cdnWasm);
      if (!res.ok) {
        throw new Error(`Failed to load pandoc.wasm from CDN: ${res.statusText}`);
      }
      wasmBuffer = await res.arrayBuffer();
    }

    const { ConsoleStdout, File, OpenFile, PreopenDirectory, WASI } = await import("@bjorn3/browser_wasi_shim");

    // Recreate the createPandocInstance logic inline to avoid bundler resolution errors on node_modules/pandoc-wasm/src/core.js
    const args = ["pandoc.wasm", "+RTS", "-H64m", "-RTS"];
    const env: string[] = [];
    const fileSystem = new Map();
    const fds = [
      new OpenFile(new File(new Uint8Array(), { readonly: true })),
      ConsoleStdout.lineBuffered((msg: string) => console.log(`[WASI stdout] ${msg}`)),
      ConsoleStdout.lineBuffered((msg: string) => console.warn(`[WASI stderr] ${msg}`)),
      new PreopenDirectory("/", fileSystem),
    ];
    const options = { debug: false };
    const wasi = new WASI(args, env, fds, options);

    interface WebAssemblyExports {
      malloc: (size: number) => number;
      hs_init_with_rtsopts: (argc: number, argv: number) => void;
      convert: (opts: number, len: number) => void;
      memory: { buffer: ArrayBuffer };
      __wasm_call_ctors: () => void;
    }

    const { instance } = await WebAssembly.instantiate(wasmBuffer, {
      wasi_snapshot_preview1: wasi.wasiImport as unknown as Record<string, unknown>,
    });

    wasi.initialize(instance as unknown as Parameters<typeof wasi.initialize>[0]);
    const exports = instance.exports as unknown as WebAssemblyExports;
    exports.__wasm_call_ctors();

    function memory_data_view() {
      return new DataView(exports.memory.buffer);
    }

    const argc_ptr = exports.malloc(4);
    memory_data_view().setUint32(argc_ptr, args.length, true);
    const argv = exports.malloc(4 * (args.length + 1));
    for (let i = 0; i < args.length; ++i) {
      const arg = exports.malloc(args[i].length + 1);
      new TextEncoder().encodeInto(
        args[i],
        new Uint8Array(
          exports.memory.buffer,
          arg,
          args[i].length
        )
      );
      memory_data_view().setUint8(arg + args[i].length, 0);
      memory_data_view().setUint32(argv + 4 * i, arg, true);
    }
    memory_data_view().setUint32(argv + 4 * args.length, 0, true);
    const argv_ptr = exports.malloc(4);
    memory_data_view().setUint32(argv_ptr, argv, true);

    exports.hs_init_with_rtsopts(argc_ptr, argv_ptr);

    async function addFile(filename: string, data: string | Blob, readonly: boolean) {
      let uint8Array;
      if (typeof data === "string") {
        uint8Array = new TextEncoder().encode(data);
      } else {
        const buffer = await data.arrayBuffer();
        uint8Array = new Uint8Array(buffer);
      }
      const file = new File(uint8Array, { readonly: readonly });
      fileSystem.set(filename, file);
    }

    async function convert(options: Record<string, unknown>, stdin: string | null, files: Record<string, Blob>) {
      const opts_str = JSON.stringify(options);
      const encoded = new TextEncoder().encode(opts_str);
      const opts_ptr = exports.malloc(encoded.length);
      new TextEncoder().encodeInto(
        opts_str,
        new Uint8Array(
          exports.memory.buffer,
          opts_ptr,
          encoded.length
        )
      );

      const localFiles = { ...files };
      fileSystem.clear();
      const in_file = new File(new Uint8Array(), { readonly: true });
      const out_file = new File(new Uint8Array(), { readonly: false });
      const err_file = new File(new Uint8Array(), { readonly: false });
      const warnings_file = new File(new Uint8Array(), { readonly: false });
      fileSystem.set("stdin", in_file);
      fileSystem.set("stdout", out_file);
      fileSystem.set("stderr", err_file);
      fileSystem.set("warnings", warnings_file);

      const knownFiles = new Set(["stdin", "stdout", "stderr", "warnings"]);

      for (const filename in localFiles) {
        await addFile(filename, localFiles[filename], true);
        knownFiles.add(filename);
      }

      const outputFileName = (options["output-file"] as string) || null;
      const extractMediaPath = (options["extract-media"] as string) || null;

      if (outputFileName) {
        await addFile(outputFileName, new Blob(), false);
        knownFiles.add(outputFileName);
      }

      if (extractMediaPath) {
        await addFile(extractMediaPath, new Blob(), false);
        if (extractMediaPath.endsWith(".zip")) {
          knownFiles.add(extractMediaPath);
        }
      }

      if (stdin) {
        in_file.data = new TextEncoder().encode(stdin);
      }

      exports.convert(opts_ptr, encoded.length);

      if (options["output-file"]) {
        const outputFile = fileSystem.get(options["output-file"]);
        if (outputFile && outputFile.data && outputFile.data.length > 0) {
          localFiles[options["output-file"] as string] = new Blob([outputFile.data]);
        }
      }

      if (options["extract-media"]) {
        const mediaFile = fileSystem.get(options["extract-media"]);
        if (mediaFile && mediaFile.data && mediaFile.data.length > 0) {
          localFiles[options["extract-media"] as string] = new Blob([mediaFile.data], { type: "application/zip" });
        }
      }

      const mediaFiles: Record<string, Blob> = {};
      for (const [name, fileData] of fileSystem.entries()) {
        if (!knownFiles.has(name) && fileData && fileData.data && fileData.data.length > 0) {
          const blob = new Blob([fileData.data]);
          localFiles[name] = blob;
          if (name !== outputFileName && name !== extractMediaPath) {
            mediaFiles[name] = blob;
          }
        }
      }

      const rawWarnings = new TextDecoder("utf-8", { fatal: true }).decode(warnings_file.data);
      let warnings = [];
      if (rawWarnings) {
        try {
          warnings = JSON.parse(rawWarnings);
        } catch (e) {
          console.warn("Failed to parse warnings:", e);
        }
      }

      return {
        stdout: new TextDecoder("utf-8", { fatal: true }).decode(out_file.data),
        stderr: new TextDecoder("utf-8", { fatal: true }).decode(err_file.data),
        warnings: warnings,
        files: localFiles,
        mediaFiles: mediaFiles,
      };
    }

    pandocConvertInstance = { convert };
  })();
  return pandocReady;
}

function extToPandocFormat(id: string): string {
  if (id === "md") return "markdown";
  if (id === "txt") return "plain";
  if (id === "adoc") return "asciidoc";
  if (id === "html") return "html";
  if (id === "tex") return "latex";
  if (id === "epub") return "epub";
  if (id === "pptx") return "pptx";
  if (id === "docx") return "docx";
  if (id === "odt") return "odt";
  if (id === "rtf") return "rtf";
  if (id === "rst") return "rst";
  if (id === "org") return "org";
  if (id === "mediawiki") return "mediawiki";
  return id;
}

export const pandocHandler: ConversionHandler = {
  id: "pandoc",
  label: "Pandoc",
  edges,

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    await ensurePandoc();
    const convert = (
      pandocConvertInstance as {
        convert: (
          options: Record<string, unknown>,
          stdin: string | null,
          files: Record<string, Blob>
        ) => Promise<unknown>;
      }
    ).convert;

    const fromFormat = extToPandocFormat(input.source.id);
    const toFormat = extToPandocFormat(input.target.id);
    const base = stripExtension(input.file.name);
    const outputExt = input.target.id;
    const outputName = `${base}.${outputExt}`;

    const options: Record<string, unknown> = {
      from: fromFormat,
      to: toFormat,
    };

    // Binary container formats (e.g. EPUB/DOCX/ODT/PPTX) must be passed as files,
    // and their outputs must be retrieved as files, not UTF-8 stdin/stdout text.
    const BINARY_FORMATS = new Set(["epub", "docx", "odt", "pptx"]);
    const isBinaryInput = BINARY_FORMATS.has(input.source.id);
    const isBinaryOutput = BINARY_FORMATS.has(input.target.id);
    const useFiles = isBinaryInput || isBinaryOutput;

    let blob: Blob;

    if (useFiles) {
      options["output-file"] = outputName;
      options["input-files"] = [input.file.name];
      const fileBytes = new Uint8Array(await input.file.arrayBuffer());
      const blobInput = new Blob([fileBytes]);
      const result = await convert(options, null, { [input.file.name]: blobInput });

      // Log stderr for debugging conversion issues
      const stderr = (result as { stderr?: string }).stderr;
      if (stderr) {
        console.warn(`[pandoc] stderr for ${input.source.id} → ${input.target.id}:`, stderr);
      }

      // Try to get the output file from the files dictionary
      const files = (result as { files?: Record<string, unknown> }).files;
      const outFile = files?.[outputName];

      if (outFile instanceof Blob) {
        blob = outFile;
      } else if (typeof outFile === "string" && outFile.length > 0) {
        blob = new Blob([outFile], { type: input.target.mime });
      } else if (outFile instanceof Uint8Array || outFile instanceof ArrayBuffer) {
        blob = new Blob([outFile], { type: input.target.mime });
      } else {
        // Output file not found by expected name — check all files for any new output
        let foundOutput: Blob | null = null;
        if (files) {
          for (const [name, value] of Object.entries(files)) {
            // Skip the input file
            if (name === input.file.name) continue;
            if (value instanceof Blob && value.size > 0) {
              foundOutput = value;
              break;
            }
          }
        }

        if (foundOutput) {
          blob = foundOutput;
        } else {
          // Fall back to stdout
          const stdout = (result as { stdout?: unknown }).stdout;
          if (typeof stdout === "string" && stdout.length > 0) {
            blob = new Blob([stdout], { type: input.target.mime });
          } else if (stdout instanceof Uint8Array || stdout instanceof ArrayBuffer) {
            blob = new Blob([stdout], { type: input.target.mime });
          } else {
            const errMsg = stderr
              ? `Pandoc error: ${stderr.slice(0, 200)}`
              : `Pandoc did not produce expected output file: ${outputName}`;
            throw new Error(errMsg);
          }
        }
      }
    } else {
      const text = await input.file.text();
      const result = await convert(options, text, {});
      const stdout = (result as { stdout?: unknown }).stdout;
      if (typeof stdout !== "string") {
        throw new Error("Pandoc returned non-text stdout for text conversion");
      }
      blob = new Blob([stdout], { type: input.target.mime });
    }

    return {
      blob,
      filename: `${base}.${outputExt}`,
      format: lookupFormat(outputExt) ?? input.target,
    };
  },
};

export default pandocHandler;
