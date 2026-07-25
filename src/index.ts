import type { Frequency, KlineBar, StockOrderBook, StockTradeTick } from './types.js';
import { assertMarketCode, type Fetcher } from './common.js';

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
import {
  buildSinaKlineUrl,
  getSinaKlineBars,
  parseSinaBars,
} from './sina/kline.js';
import {
  buildTencentDayUrl,
  buildTencentMinuteUrl,
  getTencentDayKlineBars,
  getTencentMinuteKlineBars,
  parseTencentDayBars,
  parseTencentMinuteBars,
} from './tencent/kline.js';
import {
  buildTencentOrderBookUrl,
  buildTencentTradeTicksUrl,
  getTencentOrderBook,
  getTencentTradeTicks,
  parseTencentOrderBook,
  parseTencentTradeTicks,
} from './tencent/realtime.js';
import {
  buildBaiduQuotationUrl,
  getBaiduOrderBook,
  getBaiduTradeTicks,
  parseBaiduOrderBook,
  parseBaiduTradeTicks,
} from './baidu/quotation.js';
import {
  buildEastDailyCapitalFlowUrl,
  buildEastMinuteCapitalFlowUrl,
  getDailyCapitalFlow as fetchDailyCapitalFlow,
  getMinuteCapitalFlow as fetchMinuteCapitalFlow,
  parseEastDailyCapitalFlow,
  parseEastMinuteCapitalFlow,
} from './eastmoney/capital-flow.js';
import {
  buildEastFundDividendUrl,
  buildEastStockDividendUrl,
  getDividendRecords as fetchDividendRecords,
  parseEastFundDividends,
  parseEastStockDividends,
} from './eastmoney/dividend.js';
import {
  buildEastMarginFinancingUrl,
  getMarginFinancingRecords as fetchMarginFinancingRecords,
  parseEastMarginFinancing,
} from './eastmoney/margin.js';

export type GetKlineBarsOptions = {
  frequency?: Frequency;
  count?: number;
  endDate?: string;
  fetcher?: Fetcher;
};

type FetchOptions = {
  fetcher?: Fetcher;
  limit?: number;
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

export async function getOrderBook(code: string, options: { fetcher?: Fetcher } = {}): Promise<StockOrderBook> {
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

export async function getTradeTicks(code: string, options: FetchOptions = {}): Promise<StockTradeTick[]> {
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

export async function getMinuteCapitalFlow(
  code: string,
  options: FetchOptions = {},
): Promise<Awaited<ReturnType<typeof fetchMinuteCapitalFlow>>> {
  return fetchMinuteCapitalFlow(assertMarketCode(code), options);
}

export async function getDailyCapitalFlow(
  code: string,
  options: Parameters<typeof fetchDailyCapitalFlow>[1] = {},
): Promise<Awaited<ReturnType<typeof fetchDailyCapitalFlow>>> {
  return fetchDailyCapitalFlow(assertMarketCode(code), options);
}

export async function getMarginFinancingRecords(
  code: string,
  options: FetchOptions = {},
): Promise<Awaited<ReturnType<typeof fetchMarginFinancingRecords>>> {
  return fetchMarginFinancingRecords(assertMarketCode(code), options);
}

export async function getDividendRecords(
  code: string,
  options: Parameters<typeof fetchDividendRecords>[1] = {},
): Promise<Awaited<ReturnType<typeof fetchDividendRecords>>> {
  return fetchDividendRecords(assertMarketCode(code), options);
}

export {
  buildBaiduQuotationUrl,
  buildEastDailyCapitalFlowUrl,
  buildEastFundDividendUrl,
  buildEastMarginFinancingUrl,
  buildEastMinuteCapitalFlowUrl,
  buildEastStockDividendUrl,
  buildSinaKlineUrl,
  buildTencentDayUrl,
  buildTencentMinuteUrl,
  buildTencentOrderBookUrl,
  buildTencentTradeTicksUrl,
  parseBaiduOrderBook,
  parseBaiduTradeTicks,
  parseEastDailyCapitalFlow,
  parseEastFundDividends,
  parseEastMarginFinancing,
  parseEastMinuteCapitalFlow,
  parseEastStockDividends,
  parseSinaBars,
  parseTencentDayBars,
  parseTencentMinuteBars,
  parseTencentOrderBook,
  parseTencentTradeTicks,
};
