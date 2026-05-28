export function yieldToMain(): Promise<void> {
  return new Promise((resolve) => {
    const sched = globalThis as typeof globalThis & {
      scheduler?: { yield?: () => Promise<void> };
    };
    if (sched.scheduler?.yield) {
      sched.scheduler
        .yield()
        .then(resolve)
        .catch(() => setTimeout(resolve, 0));
      return;
    }
    setTimeout(resolve, 0);
  });
}

export async function runPool<T>(tasks: (() => Promise<T>)[], concurrency: number): Promise<T[]> {
  const results: T[] = Array.from({ length: tasks.length });
  let next = 0;

  async function worker(): Promise<void> {
    while (next < tasks.length) {
      const i = next++;
      results[i] = await tasks[i]();
      await yieldToMain();
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, tasks.length) }, () => worker());
  await Promise.all(workers);
  return results;
}
