import type { FormatSpec } from "./formats";

interface OfficeHtmlWorkerRequest {
  id: number;
  sourceId: string;
  bytes: ArrayBuffer;
}

interface OfficeHtmlWorkerSuccess {
  id: number;
  ok: true;
  html: string;
}

interface OfficeHtmlWorkerFailure {
  id: number;
  ok: false;
  error: string;
}

type OfficeHtmlWorkerResponse = OfficeHtmlWorkerSuccess | OfficeHtmlWorkerFailure;

let worker: Worker | undefined;
let nextId = 1;
const pending = new Map<
  number,
  {
    resolve: (html: string) => void;
    reject: (error: Error) => void;
  }
>();

function getWorker(): Worker {
  if (worker) return worker;

  worker = new Worker(new URL("./workers/officeHtml.worker.ts", import.meta.url), {
    type: "module",
  });

  worker.addEventListener("message", (event: MessageEvent<OfficeHtmlWorkerResponse>) => {
    const entry = pending.get(event.data.id);
    if (!entry) return;

    pending.delete(event.data.id);
    if (event.data.ok) {
      entry.resolve(event.data.html);
    } else {
      entry.reject(new Error(event.data.error));
    }
  });

  worker.addEventListener("error", (event) => {
    const error = new Error(event.message || "Office conversion worker failed");
    for (const entry of pending.values()) entry.reject(error);
    pending.clear();
    worker?.terminate();
    worker = undefined;
  });

  return worker;
}

export async function convertOfficeToHtmlInWorker(file: File, source: FormatSpec): Promise<string> {
  const id = nextId++;
  const bytes = await file.arrayBuffer();
  const activeWorker = getWorker();

  return new Promise<string>((resolve, reject) => {
    pending.set(id, { resolve, reject });
    const message: OfficeHtmlWorkerRequest = { id, sourceId: source.id, bytes };
    activeWorker.postMessage(message, [bytes]);
  });
}
