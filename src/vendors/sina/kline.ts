import type { Frequency, KlineBar } from '../../types.js';
import { DEFAULT_TIMEOUT_MS, type Fetcher, fetchJson, finiteNumber } from '../../common.js';

type SinaKlineRow = {
  day: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
};

const SINA_SCALE: Record<Frequency, number> = {
  '1d': 240,
  '1w': 1200,
  '1M': 7200,
  '1m': 1,
  '5m': 5,
  '15m': 15,
  '30m': 30,
  '60m': 60,
};

export function buildSinaKlineUrl(code: string, frequency: Frequency, count: number): string {
  const scale = SINA_SCALE[frequency];
  return `https://money.finance.sina.com.cn/quotes_service/api/json_v2.php/CN_MarketData.getKLineData?symbol=${code}&scale=${scale}&ma=5&datalen=${count}`;
}

export function parseSinaBars(rows: SinaKlineRow[]): KlineBar[] {
  return rows.map((row) => ({
    time: row.day,
    open: finiteNumber(row.open, 'open'),
    high: finiteNumber(row.high, 'high'),
    low: finiteNumber(row.low, 'low'),
    close: finiteNumber(row.close, 'close'),
    volume: finiteNumber(row.volume, 'volume'),
  }));
}

export async function getSinaKlineBars(
  code: string,
  frequency: Frequency,
  count: number,
  fetcher: Fetcher,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<KlineBar[]> {
  const payload = await fetchJson(fetcher, buildSinaKlineUrl(code, frequency, count), timeoutMs);
  return parseSinaBars(payload as SinaKlineRow[]);
}
