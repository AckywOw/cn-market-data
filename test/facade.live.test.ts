import { describe, expect, it } from 'vitest';
import {
  getDailyCapitalFlow,
  getDividendRecords,
  getKlineBars,
  getMarginFinancingRecords,
  getMinuteCapitalFlow,
  getOrderBook,
  getTradeTicks,
} from '../src/index.js';

const LIVE = process.env.LIVE_MARKET === '1';

function assertBarShape(bar: {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}) {
  expect(bar.time).toBeTruthy();
  expect(Number.isFinite(bar.open)).toBe(true);
  expect(Number.isFinite(bar.high)).toBe(true);
  expect(Number.isFinite(bar.low)).toBe(true);
  expect(Number.isFinite(bar.close)).toBe(true);
  expect(Number.isFinite(bar.volume)).toBe(true);
  expect(bar.high).toBeGreaterThanOrEqual(bar.low);
}

describe.skipIf(!LIVE)('Facade live — A-share sh601398 (工商银行)', () => {
  it(
    'getKlineBars daily',
    async () => {
      const bars = await getKlineBars('sh601398', { frequency: '1d', count: 30 });
      expect(bars.length).toBeGreaterThan(10);
      assertBarShape(bars.at(-1)!);
    },
    30_000,
  );

  it(
    'getOrderBook',
    async () => {
      const book = await getOrderBook('sh601398');
      expect(book.code).toBe('sh601398');
      expect(book.asks.length).toBeGreaterThan(0);
      expect(book.bids.length).toBeGreaterThan(0);
      expect(book.asks[0]!.price).toBeGreaterThan(0);
    },
    30_000,
  );

  it(
    'getTradeTicks',
    async () => {
      const ticks = await getTradeTicks('sh601398', { limit: 20 });
      // After hours may be empty on some vendors; allow empty but shape-check when present.
      expect(Array.isArray(ticks)).toBe(true);
      if (ticks.length > 0) {
        expect(ticks[0]!.code).toBe('sh601398');
        expect(ticks[0]!.price).toBeGreaterThan(0);
      }
    },
    30_000,
  );

  it(
    'getMinuteCapitalFlow / getDailyCapitalFlow',
    async () => {
      const minute = await getMinuteCapitalFlow('sh601398', { limit: 20 });
      const daily = await getDailyCapitalFlow('sh601398', { limit: 20 });
      expect(Array.isArray(minute)).toBe(true);
      expect(Array.isArray(daily)).toBe(true);
      expect(daily.length).toBeGreaterThan(0);
      expect(daily.at(-1)!.tradeDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    },
    30_000,
  );

  it(
    'getMarginFinancingRecords',
    async () => {
      const rows = await getMarginFinancingRecords('sh601398', { limit: 5 });
      expect(rows.length).toBeGreaterThan(0);
      expect(rows[0]!.code).toBe('sh601398');
      expect(rows[0]!.tradeDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    },
    30_000,
  );

  it(
    'getDividendRecords stock cash amount',
    async () => {
      const rows = await getDividendRecords('sh601398');
      expect(rows.length).toBeGreaterThan(0);
      const withCash = rows.find((row) => row.cashDividendPerShare !== null);
      expect(withCash).toBeTruthy();
      expect(withCash!.cashDividendPerShare).toBeGreaterThan(0);
      // ICBC latest known precision sample when present
      const sample = rows.find((row) => row.reportDate === '2026-05-07');
      if (sample) {
        expect(sample.cashDividendPerShare).toBeCloseTo(0.1689, 6);
      }
    },
    30_000,
  );
});

describe.skipIf(!LIVE)('Facade live — ETF sh515080 / sh510300', () => {
  it(
    'getKlineBars for ETF',
    async () => {
      const bars = await getKlineBars('sh515080', { frequency: '1d', count: 20 });
      expect(bars.length).toBeGreaterThan(5);
      assertBarShape(bars.at(-1)!);
    },
    30_000,
  );

  it(
    'getDividendRecords for dividend ETF',
    async () => {
      const rows = await getDividendRecords('sh515080');
      expect(rows.length).toBeGreaterThan(0);
      expect(rows[0]!.code).toBe('sh515080');
      expect(rows[0]!.cashDividendPerShare).toBeTypeOf('number');
      expect(rows[0]!.cashDividendPerShare!).toBeGreaterThan(0);
    },
    30_000,
  );

  it(
    'getDividendRecords for broad ETF sh510300',
    async () => {
      const rows = await getDividendRecords('sh510300');
      expect(rows.length).toBeGreaterThan(0);
      expect(rows[0]!.cashDividendPerShare).toBeGreaterThan(0);
    },
    30_000,
  );
});
