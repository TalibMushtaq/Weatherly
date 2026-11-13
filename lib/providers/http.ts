import { getConfig } from "@/lib/config/env";

/**
 * Shared HTTP boundary for every upstream provider. Keeping retries, timeouts,
 * a User-Agent, and error messages in one place means no provider can leak an
 * API key through a URL in an error string.
 */
export class ProviderHttpError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null) {
    super(message);
    this.name = "ProviderHttpError";
    this.status = status;
  }
}

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableNetworkError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  // Node's fetch rejects with TypeError on connection failures and with
  // TimeoutError/AbortError when the signal fires.
  return (
    err.name === "TypeError" ||
    err.name === "TimeoutError" ||
    err.name === "AbortError"
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "upstream";
  }
}

export interface FetchJsonOptions {
  /** Human-readable provider name used in error messages. */
  provider: string;
  timeoutMs?: number;
}

export async function fetchJson<T>(
  url: string,
  options: FetchJsonOptions
): Promise<T> {
  const config = getConfig();
  const timeoutMs = options.timeoutMs ?? config.providerTimeoutMs;
  const attempts = config.providerRetryAttempts + 1;
  const host = hostOf(url);

  let lastError: unknown;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const signal = AbortSignal.timeout(timeoutMs);

    try {
      const response = await fetch(url, {
        signal,
        headers: {
          Accept: "application/json",
          "User-Agent": "MusimWeather/0.1",
        },
      });

      if (!response.ok) {
        const error = new ProviderHttpError(
          `${options.provider} HTTP ${response.status} from ${host}`,
          response.status
        );
        if (RETRYABLE_STATUS.has(response.status) && attempt < attempts - 1) {
          lastError = error;
          await sleep(config.providerRetryBaseMs * 2 ** attempt);
          continue;
        }
        throw error;
      }

      return (await response.json()) as T;
    } catch (err) {
      if (err instanceof ProviderHttpError) throw err;

      lastError = err;
      if (isRetryableNetworkError(err) && attempt < attempts - 1) {
        await sleep(config.providerRetryBaseMs * 2 ** attempt);
        continue;
      }

      const reason = err instanceof Error ? err.message : String(err);
      throw new ProviderHttpError(
        `${options.provider} request failed (${host}): ${reason}`,
        null
      );
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new ProviderHttpError(`${options.provider} request failed`, null);
}
