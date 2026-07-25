import type { Frequency, KlineBar, StockOrderBook, StockTradeTick } from './types.js';
import { type Fetcher } from './common.js';

export type { Fetcher } from './common.js';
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
  getDailyCapitalFlow,
  getMinuteCapitalFlow,
  parseEastDailyCapitalFlow,
  parseEastMinuteCapitalFlow,
} from './eastmoney/capital-flow.js';
import {
  buildEastFundDividendUrl,
  buildEastStockDividendUrl,
  getDividendRecords,
  parseEastFundDividends,
  parseEastStockDividends,
} from './eastmoney/dividend.js';
import { buildEastMarginFinancingUrl, getMarginFinancingRecords, parseEastMarginFinancing } from './eastmoney/margin.js';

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
  const frequency = options.frequency ?? '1d';
  const count = options.count ?? 10;
  const fetcher = options.fetcher ?? fetch;

  if (['1d', '1w', '1M'].includes(frequency)) {
    try {
      return await getSinaKlineBars(code, frequency, count, fetcher);
    } catch {
      return getTencentDayKlineBars(code, frequency, count, options.endDate ?? '', fetcher);
    }
  }

  if (frequency === '1m') {
    return getTencentMinuteKlineBars(code, frequency, count, fetcher);
  }

  try {
    return await getSinaKlineBars(code, frequency, count, fetcher);
  } catch {
    return getTencentMinuteKlineBars(code, frequency, count, fetcher);
  }
}

export async function getOrderBook(code: string, options: { fetcher?: Fetcher } = {}): Promise<StockOrderBook> {
  const fetcher = options.fetcher ?? fetch;

  try {
    const orderBook = await getTencentOrderBook(code, fetcher);
    if (orderBook) return orderBook;
  } catch {
    // adata falls back to Baidu when Tencent has no usable order-book data.
  }

  const orderBook = await getBaiduOrderBook(code, fetcher);
  if (!orderBook) {
    throw new Error(`${code} 没有五档行情数据`);
  }

  return orderBook;
}

export async function getTradeTicks(code: string, options: FetchOptions = {}): Promise<StockTradeTick[]> {
  const fetcher = options.fetcher ?? fetch;
  const limit = options.limit ?? DEFAULT_TRADE_TICK_COUNT;

  try {
    const ticks = await getBaiduTradeTicks(code, fetcher);
    if (ticks.length > 0) return ticks.slice(-limit);
  } catch {
    // adata falls back to Tencent when Baidu has no usable trade-tick data.
  }

  return (await getTencentTradeTicks(code, fetcher)).slice(-limit);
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
  getDailyCapitalFlow,
  getDividendRecords,
  getMarginFinancingRecords,
  getMinuteCapitalFlow,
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
