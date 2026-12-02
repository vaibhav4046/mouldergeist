// src/lib/single-flight.ts
// Request coalescing map: concurrent callers requesting the same cold key share
// one upstream promise instead of triggering thundering-herd bursts.

const inFlight = new Map<string, Promise<unknown>>();

export function singleFlight<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const existing = inFlight.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const promise = loader().finally(() => {
    inFlight.delete(key);
  });
  inFlight.set(key, promise);
  return promise;
}
