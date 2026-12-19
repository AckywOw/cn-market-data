import type { StockOrderBook, StockTradeTick } from '../../types.js';
import { DEFAULT_TIMEOUT_MS, type Fetcher, fetchJson, rawCode, shanghaiTimeFromSeconds, finiteNumber } from '../../common.js';
import { orderBookLevel } from '../order-book.js';

export function buildBaiduQuotationUrl(code: string): string {
  const stockCode = rawCode(code);
  return `https://finance.pae.baidu.com/vapi/v1/getquotation?srcid=5353&all=1&pointType=string&group=quotation_minute_ab&query=${stockCode}&code=${stockCode}&market_type=ab&newFormat=1&finClientType=pc`;
}

export function parseBaiduOrderBook(payload: unknown, code: string): StockOrderBook | null {
  const result = (payload as { Result?: { basicinfos?: { name?: unknown }; askinfos?: unknown[]; buyinfos?: unknown[] } }).Result;
  if (!result || !Array.isArray(result.askinfos) || !Array.isArray(result.buyinfos)) return null;
  if (result.askinfos.length < 5 || result.buyinfos.length < 5) return null;

  const asks = result.askinfos
    .slice(0, 5)
    .reverse()
    .map((row, index) => {
      const ask = row as { askprice?: unknown; askvolume?: unknown };
      return orderBookLevel(index + 1, ask.askprice, ask.askvolume);
    });

  const bids = result.buyinfos.slice(0, 5).map((row, index) => {
    const bid = row as { bidprice?: unknown; bidvolume?: unknown };
    return orderBookLevel(index + 1, bid.bidprice, bid.bidvolume);
  });

  return {
    code,
    shortName: String(result.basicinfos?.name ?? ''),
    asks,
    bids,
  };
}

export function parseBaiduTradeTicks(payload: unknown, code: string): StockTradeTick[] {
  const rows = (payload as { Result?: { detailinfos?: unknown[] } }).Result?.detailinfos;
  if (!Array.isArray(rows)) return [];

  return rows.map((row) => {
    const values = row as unknown[];
    return {
      code,
      tradeTime: shanghaiTimeFromSeconds(values[0]),
      price: finiteNumber(values[2], 'price'),
      volume: finiteNumber(values[1], 'volume'),
      bsType: String(values[4] ?? ''),
    };
  });
}

export async function getBaiduOrderBook(
  code: string,
  fetcher: Fetcher,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<StockOrderBook | null> {
  return parseBaiduOrderBook(await fetchJson(fetcher, buildBaiduQuotationUrl(code), timeoutMs), code);
}

export async function getBaiduTradeTicks(
  code: string,
  fetcher: Fetcher,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<StockTradeTick[]> {
  return parseBaiduTradeTicks(await fetchJson(fetcher, buildBaiduQuotationUrl(code), timeoutMs), code);
}
