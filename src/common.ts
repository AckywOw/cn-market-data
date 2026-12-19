export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

export const DEFAULT_TIMEOUT_MS = 15_000;

/** A-share / China ETF codes only: sh###### or sz######. */
const MARKET_CODE_PATTERN = /^(sh|sz)\d{6}$/;

/**
 * Normalize and validate a market code.
 * Supports A-share and China-listed ETFs. Hong Kong / US codes are rejected.
 */
export function assertMarketCode(code: string): string {
  const normalized = String(code).trim().toLowerCase();
  if (!MARKET_CODE_PATTERN.test(normalized)) {
    throw new Error(
      `unsupported market code: ${code}; expected sh###### or sz###### (A-share / China ETF only)`,
    );
  }
  return normalized;
}

export function rawCode(code: string): string {
  return code.slice(2);
}

export function eastSecid(code: string): string {
  return `${code.startsWith('sh') ? 1 : 0}.${rawCode(code)}`;
}

export function finiteNumber(value: unknown, field: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`invalid number for ${field}`);
  }
  return parsed;
}

export function optionalNumber(value: unknown): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function assignNumber<T extends object>(target: T, key: keyof T, value: unknown): void {
  const parsed = optionalNumber(value);
  if (parsed !== undefined) {
    target[key] = parsed as T[keyof T];
  }
}

export function dateOnly(value: string): string {
  return value.split(' ')[0];
}

const SHANGHAI_TIME_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

export function shanghaiTimeFromSeconds(value: unknown): string {
  const seconds = finiteNumber(value, 'time');
  const parts = SHANGHAI_TIME_FORMATTER
    .formatToParts(new Date(seconds * 1000))
    .reduce<Record<string, string>>((acc, part) => {
      acc[part.type] = part.value;
      return acc;
    }, {});

  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
}

export function sliceLast<T>(items: T[], limit: number): T[] {
  if (!Number.isFinite(limit) || limit <= 0) return [];
  return items.slice(-limit);
}

async function withTimeout<T>(
  url: string,
  timeoutMs: number,
  run: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await run(controller.signal);
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`request timed out after ${timeoutMs}ms: ${url}`, { cause: error });
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchResponse(
  fetcher: Fetcher,
  url: string,
  signal: AbortSignal,
): Promise<Response> {
  const response = await fetcher(url, { signal });
  if (!response.ok) {
    throw new Error(`request failed: ${response.status} ${url}`);
  }
  return response;
}

export async function fetchText(
  fetcher: Fetcher,
  url: string,
  encoding = 'utf-8',
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<string> {
  return withTimeout(url, timeoutMs, async (signal) => {
    const response = await fetchResponse(fetcher, url, signal);
    return new TextDecoder(encoding).decode(await response.arrayBuffer());
  });
}

export async function fetchJson(
  fetcher: Fetcher,
  url: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<unknown> {
  return withTimeout(url, timeoutMs, async (signal) => {
    const response = await fetchResponse(fetcher, url, signal);
    try {
      return await response.json();
    } catch (error) {
      throw new Error(`invalid JSON response: ${url}`, { cause: error });
    }
  });
}
