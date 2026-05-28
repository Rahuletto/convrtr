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

  let lastFlushAt = 0;
  const MIN_FLUSH_MS = 120;

  const report = (fileIndex: number, ratio: number) => {
    const prev = pending[fileIndex];
    if (prev !== undefined && Math.abs(prev - ratio) < 0.04 && ratio < 1) {
      return;
    }
    pending[fileIndex] = ratio;
    const now = performance.now();
    if (ratio >= 1 || now - lastFlushAt >= MIN_FLUSH_MS) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastFlushAt = now;
      flush();
      return;
    }
    if (rafId === null) {
      rafId = requestAnimationFrame(() => {
        lastFlushAt = performance.now();
        flush();
      });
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
