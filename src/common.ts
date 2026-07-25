export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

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

export function shanghaiTimeFromSeconds(value: unknown): string {
  const seconds = finiteNumber(value, 'time');
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .formatToParts(new Date(seconds * 1000))
    .reduce<Record<string, string>>((acc, part) => {
      acc[part.type] = part.value;
      return acc;
    }, {});

  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
}

export async function fetchText(fetcher: Fetcher, url: string, encoding = 'utf-8'): Promise<string> {
  const response = await fetcher(url);
  if (!response.ok) {
    throw new Error(`request failed: ${response.status}`);
  }

  return new TextDecoder(encoding).decode(await response.arrayBuffer());
}

export async function fetchJson(fetcher: Fetcher, url: string): Promise<unknown> {
  const response = await fetcher(url);
  if (!response.ok) {
    throw new Error(`request failed: ${response.status}`);
  }

  return response.json();
}
