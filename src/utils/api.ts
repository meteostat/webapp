/**
 * JSON requests to the Meteostat API that always settle: a request that hangs is aborted
 * after a timeout, and HTTP errors and invalid JSON are thrown like network errors, so
 * callers can end their loading state and offer a retry.
 */

export type ApiErrorKind = 'timeout' | 'network' | 'http' | 'parse';

export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    readonly status?: number
  ) {
    super(status ? `API request failed (${kind} ${status})` : `API request failed (${kind})`);
    this.name = 'ApiError';
  }
}

/** Default time a request (including reading the body) may take before it's aborted */
export const API_TIMEOUT = 20_000;

export async function fetchJson<T = any>(
  url: string,
  { timeout = API_TIMEOUT, ...init }: RequestInit & { timeout?: number } = {}
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    let response: Response;
    try {
      response = await fetch(url, { ...init, signal: controller.signal });
    } catch {
      throw new ApiError(controller.signal.aborted ? 'timeout' : 'network');
    }
    if (!response.ok) throw new ApiError('http', response.status);
    try {
      return (await response.json()) as T;
    } catch {
      throw new ApiError(controller.signal.aborted ? 'timeout' : 'parse', response.status);
    }
  } finally {
    clearTimeout(timer);
  }
}
