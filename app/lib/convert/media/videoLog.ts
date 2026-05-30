/** Dev-facing logs for video tier selection (filter console by `convrtr:video`). */

const PREFIX = "[convrtr:video]";

export function videoLog(step: string, detail?: Record<string, unknown> | string) {
  if (typeof console === "undefined") return;
  if (detail === undefined) {
    console.info(`${PREFIX} ${step}`);
    return;
  }
  if (typeof detail === "string") {
    console.info(`${PREFIX} ${step}`, detail);
    return;
  }
  console.info(`${PREFIX} ${step}`, detail);
}

export function videoLogWarn(step: string, detail?: Record<string, unknown> | string) {
  if (typeof console === "undefined") return;
  if (typeof detail === "string") {
    console.warn(`${PREFIX} ${step}`, detail);
    return;
  }
  console.warn(`${PREFIX} ${step}`, detail ?? "");
}

/** First/last N chars of ffmpeg log dump for debugging empty probes. */
export function logSnippet(label: string, text: string, maxLen = 800) {
  const t = text.trim();
  if (!t) {
    videoLogWarn(`${label}: empty`);
    return;
  }
  if (t.length <= maxLen) {
    videoLog(`${label} snippet`, t);
    return;
  }
  videoLog(`${label} snippet`, {
    head: t.slice(0, maxLen / 2),
    tail: t.slice(-maxLen / 2),
    totalChars: t.length,
  });
}
