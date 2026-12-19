import type { CapitalFlowPoint, DailyCapitalFlowPoint } from '../../types.js';
import { type Fetcher, eastSecid, fetchJson, finiteNumber, sliceLast } from '../../common.js';

type FetchOptions = {
  fetcher?: Fetcher;
  limit?: number;
  timeoutMs?: number;
};

type CapitalFlowRange = {
  startDate?: string;
  endDate?: string;
};

const DEFAULT_MINUTE_FLOW_COUNT = 60;
const DEFAULT_DAILY_FLOW_COUNT = 30;

export function buildEastMinuteCapitalFlowUrl(code: string): string {
  return `https://push2.eastmoney.com/api/qt/stock/fflow/kline/get?lmt=0&klt=1&fields1=f1,f2,f3,f7&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61,f62,f63,f64,f65&secid=${eastSecid(code)}`;
}

export function buildEastDailyCapitalFlowUrl(code: string): string {
  return `https://push2his.eastmoney.com/api/qt/stock/fflow/daykline/get?lmt=0&klt=101&fields1=f1,f2,f3,f7&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61&secid=${eastSecid(code)}`;
}

export function parseEastMinuteCapitalFlow(payload: unknown, code: string): CapitalFlowPoint[] {
  const lines = (payload as { data?: { klines?: unknown[] } }).data?.klines;
  if (!Array.isArray(lines)) return [];

  return lines.map((line) => {
    const [tradeTime, main, small, medium, large, max] = String(line).split(',');
    return {
      code,
      tradeTime,
      mainNetInflow: finiteNumber(main, 'mainNetInflow'),
      smallNetInflow: finiteNumber(small, 'smallNetInflow'),
      mediumNetInflow: finiteNumber(medium, 'mediumNetInflow'),
      largeNetInflow: finiteNumber(large, 'largeNetInflow'),
      maxNetInflow: finiteNumber(max, 'maxNetInflow'),
    };
  });
}

export function parseEastDailyCapitalFlow(
  payload: unknown,
  code: string,
  range: CapitalFlowRange = {},
): DailyCapitalFlowPoint[] {
  const lines = (payload as { data?: { klines?: unknown[] } }).data?.klines;
  if (!Array.isArray(lines)) return [];

  return lines
    .map((line) => {
      const [tradeDate, main, small, medium, large, max] = String(line).split(',');
      return {
        code,
        tradeDate,
        mainNetInflow: finiteNumber(main, 'mainNetInflow'),
        smallNetInflow: finiteNumber(small, 'smallNetInflow'),
        mediumNetInflow: finiteNumber(medium, 'mediumNetInflow'),
        largeNetInflow: finiteNumber(large, 'largeNetInflow'),
        maxNetInflow: finiteNumber(max, 'maxNetInflow'),
      };
    })
    .filter((point) => (!range.startDate || point.tradeDate >= range.startDate) && (!range.endDate || point.tradeDate <= range.endDate));
}

export async function fetchMinuteCapitalFlow(code: string, options: FetchOptions = {}): Promise<CapitalFlowPoint[]> {
  const fetcher = options.fetcher ?? fetch;
  const limit = options.limit ?? DEFAULT_MINUTE_FLOW_COUNT;
  if (!Number.isFinite(limit) || limit <= 0) return [];
  const payload = await fetchJson(fetcher, buildEastMinuteCapitalFlowUrl(code), options.timeoutMs);
  return sliceLast(parseEastMinuteCapitalFlow(payload, code), limit);
}

export async function fetchDailyCapitalFlow(
  code: string,
  options: FetchOptions & CapitalFlowRange = {},
): Promise<DailyCapitalFlowPoint[]> {
  const fetcher = options.fetcher ?? fetch;
  const limit = options.limit ?? DEFAULT_DAILY_FLOW_COUNT;
  if (!Number.isFinite(limit) || limit <= 0) return [];
  const payload = await fetchJson(fetcher, buildEastDailyCapitalFlowUrl(code), options.timeoutMs);
  return sliceLast(parseEastDailyCapitalFlow(payload, code, options), limit);
}
