import type { Frequency, KlineBar } from '../../types.js';
import { DEFAULT_TIMEOUT_MS, type Fetcher, dateOnly, fetchJson, finiteNumber } from '../../common.js';

const TENCENT_DAY_UNIT: Partial<Record<Frequency, string>> = {
  '1d': 'day',
  '1w': 'week',
  '1M': 'month',
};

export function buildTencentDayUrl(code: string, frequency: Frequency, count: number, endDate = ''): string {
  const unit = TENCENT_DAY_UNIT[frequency];
  if (!unit) {
    throw new Error(`unsupported Tencent day frequency: ${frequency}`);
  }

  return `https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=${code},${unit},,${dateOnly(endDate)},${count},qfq`;
}

export function buildTencentMinuteUrl(code: string, frequency: Frequency, count: number): string {
  const minute = Number(frequency.slice(0, -1));
  if (!Number.isFinite(minute)) {
    throw new Error(`unsupported Tencent minute frequency: ${frequency}`);
  }

  return `https://ifzq.gtimg.cn/appstock/app/kline/mkline?param=${code},m${minute},,${count}`;
}

export function parseTencentDayBars(payload: unknown, code: string, unit: string): KlineBar[] {
  const stock = (payload as { data?: Record<string, Record<string, unknown>> }).data?.[code];
  const qfqKey = `qfq${unit}`;
  const rows = (stock?.[qfqKey] ?? stock?.[unit]) as unknown[] | undefined;

  if (!Array.isArray(rows)) {
    throw new Error('invalid Tencent day response');
  }

  return rows.map((row) => {
    const values = row as unknown[];
    return {
      time: String(values[0]),
      open: finiteNumber(values[1], 'open'),
      close: finiteNumber(values[2], 'close'),
      high: finiteNumber(values[3], 'high'),
      low: finiteNumber(values[4], 'low'),
      volume: finiteNumber(values[5], 'volume'),
    };
  });
}

export function parseTencentMinuteBars(payload: unknown, code: string, minute: number): KlineBar[] {
  const stock = (payload as { data?: Record<string, Record<string, unknown>> }).data?.[code];
  const rows = stock?.[`m${minute}`] as unknown[] | undefined;

  if (!Array.isArray(rows)) {
    throw new Error('invalid Tencent minute response');
  }

  const latestClose = (stock?.qt as Record<string, unknown[]> | undefined)?.[code]?.[3];

  return rows.map((row, index) => {
    const values = row as unknown[];
    const isLast = index === rows.length - 1;
    return {
      time: String(values[0]),
      open: finiteNumber(values[1], 'open'),
      close: finiteNumber(isLast && latestClose !== undefined ? latestClose : values[2], 'close'),
      high: finiteNumber(values[3], 'high'),
      low: finiteNumber(values[4], 'low'),
      volume: finiteNumber(values[5], 'volume'),
    };
  });
}

export async function getTencentDayKlineBars(
  code: string,
  frequency: Frequency,
  count: number,
  endDate: string,
  fetcher: Fetcher,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<KlineBar[]> {
  const unit = TENCENT_DAY_UNIT[frequency];
  if (!unit) {
    throw new Error(`unsupported day frequency: ${frequency}`);
  }

  const payload = await fetchJson(fetcher, buildTencentDayUrl(code, frequency, count, endDate), timeoutMs);
  return parseTencentDayBars(payload, code, unit);
}

export async function getTencentMinuteKlineBars(
  code: string,
  frequency: Frequency,
  count: number,
  fetcher: Fetcher,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<KlineBar[]> {
  const minute = Number(frequency.slice(0, -1));
  const payload = await fetchJson(fetcher, buildTencentMinuteUrl(code, frequency, count), timeoutMs);
  return parseTencentMinuteBars(payload, code, minute);
}
