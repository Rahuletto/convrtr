/** Let React commit and the browser paint before heavy WASM work. */
export function deferToUiPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setTimeout(resolve, 0);
      });
    });
  });
}

export interface BatchedProgressReporter {
  (fileIndex: number, ratio: number): void;
  flush(): void;
}

/** Coalesce progress callbacks to at most one React update per animation frame. */
export function createBatchedProgressReporter(
  onBatch: (updates: Record<number, number>) => void,
): BatchedProgressReporter {
  const pending: Record<number, number> = {};
  let rafId: number | null = null;

  const flush = () => {
    rafId = null;
    if (Object.keys(pending).length === 0) return;
    const batch = { ...pending };
    for (const k of Object.keys(pending)) {
      delete pending[Number(k)];
    }
    onBatch(batch);
  };

  const report = (fileIndex: number, ratio: number) => {
    const prev = pending[fileIndex];
    if (prev !== undefined && Math.abs(prev - ratio) < 0.015 && ratio < 1) {
      return;
    }
    pending[fileIndex] = ratio;
    if (rafId === null) {
      rafId = requestAnimationFrame(flush);
    }
  };

  report.flush = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    flush();
  };

  return report;
}
