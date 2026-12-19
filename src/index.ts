/**
 * Public Facade — the only supported entry for consumers.
 * Vendor URL builders / parsers live under src/vendors/ and are not exported.
 */
import type {
  CapitalFlowPoint,
  DailyCapitalFlowPoint,
  Frequency,
  KlineBar,
  StockDividendRecord,
  StockMarginFinancingRecord,
  StockOrderBook,
  StockTradeTick,
} from './types.js';
import { assertMarketCode, DEFAULT_TIMEOUT_MS, type Fetcher, sliceLast } from './common.js';
import { getSinaKlineBars } from './vendors/sina/kline.js';
import { getTencentDayKlineBars, getTencentMinuteKlineBars } from './vendors/tencent/kline.js';
import { getTencentOrderBook, getTencentTradeTicks } from './vendors/tencent/realtime.js';
import { getBaiduOrderBook, getBaiduTradeTicks } from './vendors/baidu/quotation.js';
import {
  fetchDailyCapitalFlow,
  fetchMinuteCapitalFlow,
} from './vendors/eastmoney/capital-flow.js';
import { fetchDividendRecords } from './vendors/eastmoney/dividend.js';
import { fetchMarginFinancingRecords } from './vendors/eastmoney/margin.js';

export type { Fetcher } from './common.js';
export { assertMarketCode } from './common.js';
export type {
  CapitalFlowPoint,
  DailyCapitalFlowPoint,
  Frequency,
  KlineBar,
  OrderBookLevel,
  StockDividendRecord,
  StockMarginFinancingRecord,
  StockOrderBook,
  StockTradeTick,
} from './types.js';

/** Shared request options for all Facade methods. */
export type RequestOptions = {
  fetcher?: Fetcher;
  /** Per-request timeout in milliseconds. Defaults to 15000. */
  timeoutMs?: number;
};

export type LimitOptions = RequestOptions & {
  limit?: number;
};

export type GetKlineBarsOptions = RequestOptions & {
  frequency?: Frequency;
  count?: number;
  endDate?: string;
};

export type GetDailyCapitalFlowOptions = LimitOptions & {
  startDate?: string;
  endDate?: string;
};

const DEFAULT_TRADE_TICK_COUNT = 60;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function getKlineBars(code: string, options: GetKlineBarsOptions = {}): Promise<KlineBar[]> {
  const normalized = assertMarketCode(code);
  const frequency = options.frequency ?? '1d';
  const count = options.count ?? 10;
  const fetcher = options.fetcher ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (frequency === '1m') {
    return getTencentMinuteKlineBars(normalized, frequency, count, fetcher, timeoutMs);
  }

  const isDay = frequency === '1d' || frequency === '1w' || frequency === '1M';
  try {
    return await getSinaKlineBars(normalized, frequency, count, fetcher, timeoutMs);
  } catch (primaryError) {
    try {
      return isDay
        ? await getTencentDayKlineBars(normalized, frequency, count, options.endDate ?? '', fetcher, timeoutMs)
        : await getTencentMinuteKlineBars(normalized, frequency, count, fetcher, timeoutMs);
    } catch (fallbackError) {
      throw new Error(
        `kline request failed for ${normalized} (${frequency}): primary ${errorMessage(primaryError)}; fallback ${errorMessage(fallbackError)}`,
        { cause: primaryError },
      );
    }
  }
}

export async function getOrderBook(code: string, options: RequestOptions = {}): Promise<StockOrderBook> {
  const normalized = assertMarketCode(code);
  const fetcher = options.fetcher ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  let primaryError: unknown;
  try {
    const orderBook = await getTencentOrderBook(normalized, fetcher, timeoutMs);
    if (orderBook) return orderBook;
  } catch (error) {
    primaryError = error;
  }

  let fallbackError: unknown;
  try {
    const orderBook = await getBaiduOrderBook(normalized, fetcher, timeoutMs);
    if (orderBook) return orderBook;
  } catch (error) {
    fallbackError = error;
  }

  if (fallbackError) {
    throw new Error(
      `order book request failed for ${normalized}: primary ${primaryError ? errorMessage(primaryError) : 'empty response'}; fallback ${errorMessage(fallbackError)}`,
      { cause: primaryError ?? fallbackError },
    );
  }

  throw new Error(
    `${normalized} 没有五档行情数据`,
    primaryError ? { cause: primaryError } : undefined,
  );
}

export async function getTradeTicks(code: string, options: LimitOptions = {}): Promise<StockTradeTick[]> {
  const normalized = assertMarketCode(code);
  const fetcher = options.fetcher ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const limit = options.limit ?? DEFAULT_TRADE_TICK_COUNT;
  if (!Number.isFinite(limit) || limit <= 0) return [];

  let primaryError: unknown;
  try {
    const ticks = await getBaiduTradeTicks(normalized, fetcher, timeoutMs);
    if (ticks.length > 0) return sliceLast(ticks, limit);
  } catch (error) {
    primaryError = error;
  }

  try {
    return sliceLast(await getTencentTradeTicks(normalized, fetcher, timeoutMs), limit);
  } catch (fallbackError) {
    throw new Error(
      `trade ticks request failed for ${normalized}: primary ${primaryError ? errorMessage(primaryError) : 'empty response'}; fallback ${errorMessage(fallbackError)}`,
      { cause: primaryError ?? fallbackError },
    );
  }
}

export async function getMinuteCapitalFlow(code: string, options: LimitOptions = {}): Promise<CapitalFlowPoint[]> {
  return fetchMinuteCapitalFlow(assertMarketCode(code), options);
}

export async function getDailyCapitalFlow(
  code: string,
  options: GetDailyCapitalFlowOptions = {},
): Promise<DailyCapitalFlowPoint[]> {
  return fetchDailyCapitalFlow(assertMarketCode(code), options);
}

export async function getMarginFinancingRecords(
  code: string,
  options: LimitOptions = {},
): Promise<StockMarginFinancingRecord[]> {
  return fetchMarginFinancingRecords(assertMarketCode(code), options);
}

export async function getDividendRecords(
  code: string,
  options: LimitOptions = {},
): Promise<StockDividendRecord[]> {
  return fetchDividendRecords(assertMarketCode(code), options);
}
