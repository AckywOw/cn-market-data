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
import { assertMarketCode, type Fetcher } from './common.js';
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

export async function getKlineBars(code: string, options: GetKlineBarsOptions = {}): Promise<KlineBar[]> {
  const normalized = assertMarketCode(code);
  const frequency = options.frequency ?? '1d';
  const count = options.count ?? 10;
  const fetcher = options.fetcher ?? fetch;

  if (['1d', '1w', '1M'].includes(frequency)) {
    try {
      return await getSinaKlineBars(normalized, frequency, count, fetcher);
    } catch {
      return getTencentDayKlineBars(normalized, frequency, count, options.endDate ?? '', fetcher);
    }
  }

  if (frequency === '1m') {
    return getTencentMinuteKlineBars(normalized, frequency, count, fetcher);
  }

  try {
    return await getSinaKlineBars(normalized, frequency, count, fetcher);
  } catch {
    return getTencentMinuteKlineBars(normalized, frequency, count, fetcher);
  }
}

export async function getOrderBook(code: string, options: RequestOptions = {}): Promise<StockOrderBook> {
  const normalized = assertMarketCode(code);
  const fetcher = options.fetcher ?? fetch;

  try {
    const orderBook = await getTencentOrderBook(normalized, fetcher);
    if (orderBook) return orderBook;
  } catch {
    // Fall back to Baidu when Tencent has no usable order-book data.
  }

  const orderBook = await getBaiduOrderBook(normalized, fetcher);
  if (!orderBook) {
    throw new Error(`${normalized} 没有五档行情数据`);
  }

  return orderBook;
}

export async function getTradeTicks(code: string, options: LimitOptions = {}): Promise<StockTradeTick[]> {
  const normalized = assertMarketCode(code);
  const fetcher = options.fetcher ?? fetch;
  const limit = options.limit ?? DEFAULT_TRADE_TICK_COUNT;

  try {
    const ticks = await getBaiduTradeTicks(normalized, fetcher);
    if (ticks.length > 0) return ticks.slice(-limit);
  } catch {
    // Fall back to Tencent when Baidu has no usable trade-tick data.
  }

  return (await getTencentTradeTicks(normalized, fetcher)).slice(-limit);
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
  options: RequestOptions = {},
): Promise<StockDividendRecord[]> {
  return fetchDividendRecords(assertMarketCode(code), options);
}
