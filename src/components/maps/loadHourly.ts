import type { ObservationData } from './observations';

type Response = { id: number; ok: boolean; data?: ObservationData; error?: string };

export interface HourlyLoader {
  /** Load the hourly data of [from, to) (ms since epoch) */
  load(from: number, to: number, locale: string): Promise<ObservationData>;
  /** Stop the worker */
  dispose(): void;
}

/**
 * Load days of hourly data in a Web Worker (browser only). The worker keeps the file metadata
 * between days, so keep one loader while the map is open and dispose it afterwards.
 */
export function createHourlyLoader(): HourlyLoader {
  const worker = new Worker(new URL('./hourly.worker.ts', import.meta.url), { type: 'module' });
  const pending = new Map<number, { resolve: (data: ObservationData) => void; reject: (error: Error) => void }>();
  let next = 0;

  const failAll = (error: Error) => {
    for (const request of pending.values()) request.reject(error);
    pending.clear();
  };

  worker.onmessage = (event: MessageEvent<Response>) => {
    const request = pending.get(event.data.id);
    if (!request) return;
    pending.delete(event.data.id);
    if (event.data.ok && event.data.data) request.resolve(event.data.data);
    else request.reject(new Error(event.data.error ?? 'Loading hourly data failed'));
  };
  worker.onerror = (event) => failAll(new Error(event.message || 'Loading hourly data failed'));

  return {
    load(from, to, locale) {
      const id = ++next;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        worker.postMessage({ id, from, to, locale });
      });
    },
    dispose() {
      worker.terminate();
      failAll(new Error('Loader disposed'));
    }
  };
}
