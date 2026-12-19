import type { StockOrderBook, StockTradeTick } from '../../types.js';
import { DEFAULT_TIMEOUT_MS, type Fetcher, fetchText, finiteNumber } from '../../common.js';
import { orderBookLevel } from '../order-book.js';

export function buildTencentOrderBookUrl(code: string): string {
  return `https://web.sqt.gtimg.cn/q=${code}`;
}

export function buildTencentTradeTicksUrl(code: string, page = 0): string {
  const params = new URLSearchParams({
    appn: 'detail',
    action: 'data',
    c: code,
    p: String(page),
  });
  return `https://stock.gtimg.cn/data/index.php?${params.toString()}`;
}

export function parseTencentOrderBook(text: string, code: string): StockOrderBook | null {
  const segment = text
    .split(';')
    .map((item) => item.trim())
    .find((item) => {
      const eq = item.indexOf('=');
      return eq > 0 && item.slice(0, eq).endsWith(code);
    });
  if (!segment) return null;

  const start = segment.indexOf('"');
  const end = segment.lastIndexOf('"');
  if (start < 0 || end <= start) return null;

  const values = segment.slice(start + 1, end).split('~');
  if (values.length < 29) return null;

  return {
    code,
    shortName: String(values[1] ?? ''),
    asks: [
      orderBookLevel(1, values[19], values[20], 100),
      orderBookLevel(2, values[21], values[22], 100),
      orderBookLevel(3, values[23], values[24], 100),
      orderBookLevel(4, values[25], values[26], 100),
      orderBookLevel(5, values[27], values[28], 100),
    ],
    bids: [
      orderBookLevel(1, values[9], values[10], 100),
      orderBookLevel(2, values[11], values[12], 100),
      orderBookLevel(3, values[13], values[14], 100),
      orderBookLevel(4, values[15], values[16], 100),
      orderBookLevel(5, values[17], values[18], 100),
    ],
  };
}

export function parseTencentTradeTicks(text: string, code: string): StockTradeTick[] {
  const quotedValues = [...text.matchAll(/"([^"]*)"/g)].map((match) => match[1]);
  const tradeRows = quotedValues.find((value) => value.includes('/'));
  if (!tradeRows) return [];

  return tradeRows
    .split('|')
    .filter(Boolean)
    .map((row) => {
      const values = row.split('/');
      return {
        code,
        tradeTime: String(values[1] ?? ''),
        price: finiteNumber(values[2], 'price'),
        volume: finiteNumber(values[4], 'volume'),
        bsType: String(values[6] ?? ''),
      };
    });
}

export async function getTencentOrderBook(
  code: string,
  fetcher: Fetcher,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<StockOrderBook | null> {
  return parseTencentOrderBook(await fetchText(fetcher, buildTencentOrderBookUrl(code), 'gbk', timeoutMs), code);
}

export async function getTencentTradeTicks(
  code: string,
  fetcher: Fetcher,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<StockTradeTick[]> {
  return parseTencentTradeTicks(await fetchText(fetcher, buildTencentTradeTicksUrl(code), 'gbk', timeoutMs), code);
}
