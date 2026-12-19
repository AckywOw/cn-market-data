import { describe, expect, it } from 'vitest';
import {
  assertMarketCode,
  getDailyCapitalFlow,
  getDividendRecords,
  getKlineBars,
  getMarginFinancingRecords,
  getMinuteCapitalFlow,
  getOrderBook,
  getTradeTicks,
} from '../src/index.js';

const CAPITAL_FLOW_REQUEST_GAP_MS = 3_000;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// East Money push2 / push2his rate-limit bursts aggressively: after a few rapid
// requests the upstream accepts the TLS handshake and then closes the connection
// (Node: UND_ERR_SOCKET "other side closed"). Space capital-flow calls out so
// the live suite does not trip the limit. If upstream is already throttled,
// wait for the cooldown before re-running the suite.
async function callCapitalFlow<T>(request: () => Promise<T>): Promise<T> {
  await delay(CAPITAL_FLOW_REQUEST_GAP_MS);
  return request();
}

function assertFinitePositive(value: number, label: string) {
  expect(Number.isFinite(value), `${label} should be finite`).toBe(true);
}

function assertBar(bar: {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}) {
  expect(bar.time.length).toBeGreaterThan(0);
  assertFinitePositive(bar.open, 'open');
  assertFinitePositive(bar.high, 'high');
  assertFinitePositive(bar.low, 'low');
  assertFinitePositive(bar.close, 'close');
  expect(Number.isFinite(bar.volume)).toBe(true);
  expect(bar.high).toBeGreaterThanOrEqual(bar.low);
}

describe('assertMarketCode (pure)', () => {
  it('accepts SH/SZ codes and rejects HK / bare codes', () => {
    expect(assertMarketCode('SH601398')).toBe('sh601398');
    expect(() => assertMarketCode('hk00700')).toThrow(/unsupported market code/);
    expect(() => assertMarketCode('600519')).toThrow(/unsupported market code/);
  });
});

describe('getKlineBars', () => {
  it(
    'returns daily bars for stock sh601398',
    async () => {
      const bars = await getKlineBars('sh601398', { frequency: '1d', count: 60 });
      expect(bars.length).toBeGreaterThan(20);
      assertBar(bars[0]!);
      assertBar(bars.at(-1)!);
    },
    45_000,
  );

  it(
    'returns daily bars for ETF sh515080',
    async () => {
      const bars = await getKlineBars('sh515080', { frequency: '1d', count: 40 });
      expect(bars.length).toBeGreaterThan(10);
      assertBar(bars.at(-1)!);
    },
    45_000,
  );

  it(
    'returns weekly bars for sh600519',
    async () => {
      const bars = await getKlineBars('sh600519', { frequency: '1w', count: 20 });
      expect(bars.length).toBeGreaterThan(5);
      assertBar(bars.at(-1)!);
    },
    45_000,
  );

  it(
    'returns 15m bars for sh601398',
    async () => {
      const bars = await getKlineBars('sh601398', { frequency: '15m', count: 20 });
      expect(bars.length).toBeGreaterThan(0);
      assertBar(bars.at(-1)!);
    },
    45_000,
  );
});

describe('getOrderBook', () => {
  it(
    'returns five-level book for sh601398',
    async () => {
      const book = await getOrderBook('sh601398');
      expect(book.code).toBe('sh601398');
      expect(book.shortName.length).toBeGreaterThan(0);
      expect(book.asks.length).toBe(5);
      expect(book.bids.length).toBe(5);
      expect(book.asks[0]!.level).toBe(1);
      expect(book.bids[0]!.level).toBe(1);
      assertFinitePositive(book.asks[0]!.price, 'ask1');
      assertFinitePositive(book.bids[0]!.price, 'bid1');
    },
    45_000,
  );
});

describe('getTradeTicks', () => {
  it(
    'returns ticks array for sh601398',
    async () => {
      const ticks = await getTradeTicks('sh601398', { limit: 30 });
      expect(Array.isArray(ticks)).toBe(true);
      // Outside trading hours some vendors return empty; when present validate shape.
      if (ticks.length === 0) return;
      expect(ticks.length).toBeLessThanOrEqual(30);
      const tick = ticks.at(-1)!;
      expect(tick.code).toBe('sh601398');
      assertFinitePositive(tick.price, 'tick.price');
      expect(Number.isFinite(tick.volume)).toBe(true);
      expect(tick.tradeTime.length).toBeGreaterThan(0);
    },
    45_000,
  );
});

describe('getMinuteCapitalFlow / getDailyCapitalFlow', () => {
  it(
    'returns minute capital flow for sh601398',
    async () => {
      const points = await callCapitalFlow(() => getMinuteCapitalFlow('sh601398', { limit: 30 }));
      expect(Array.isArray(points)).toBe(true);
      if (points.length === 0) return;
      const point = points.at(-1)!;
      expect(point.code).toBe('sh601398');
      expect(point.tradeTime.length).toBeGreaterThan(0);
      expect(Number.isFinite(point.mainNetInflow)).toBe(true);
    },
    45_000,
  );

  it(
    'returns daily capital flow for sh601398',
    async () => {
      const points = await callCapitalFlow(() => getDailyCapitalFlow('sh601398', { limit: 40 }));
      expect(points.length).toBeGreaterThan(5);
      const point = points.at(-1)!;
      expect(point.code).toBe('sh601398');
      expect(point.tradeDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isFinite(point.mainNetInflow)).toBe(true);
    },
    45_000,
  );

  it(
    'filters daily capital flow by date range',
    async () => {
      const recent = await callCapitalFlow(() => getDailyCapitalFlow('sh601398', { limit: 60 }));
      expect(recent.length).toBeGreaterThan(5);
      const startDate = recent[Math.floor(recent.length / 2)]!.tradeDate;
      const endDate = recent.at(-1)!.tradeDate;

      const points = await callCapitalFlow(() =>
        getDailyCapitalFlow('sh601398', {
          startDate,
          endDate,
          limit: 60,
        }),
      );
      expect(points.length).toBeGreaterThan(0);
      for (const point of points) {
        expect(point.tradeDate >= startDate).toBe(true);
        expect(point.tradeDate <= endDate).toBe(true);
      }
    },
    45_000,
  );
});

describe('getMarginFinancingRecords', () => {
  it(
    'returns margin financing rows for sh601398',
    async () => {
      const rows = await getMarginFinancingRecords('sh601398', { limit: 7 });
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.length).toBeLessThanOrEqual(7);
      const row = rows[0]!;
      expect(row.code).toBe('sh601398');
      expect(row.rawCode).toBe('601398');
      expect(row.tradeDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(row.name.length).toBeGreaterThan(0);
    },
    45_000,
  );
});

describe('getDividendRecords', () => {
  it(
    'returns stock dividends with per-share cash for sh601398',
    async () => {
      const rows = await getDividendRecords('sh601398');
      expect(rows.length).toBeGreaterThan(0);
      expect(rows[0]!.code).toBe('sh601398');
      const withCash = rows.filter((row) => row.cashDividendPerShare !== null);
      expect(withCash.length).toBeGreaterThan(0);
      expect(withCash[0]!.cashDividendPerShare!).toBeGreaterThan(0);
      expect(withCash[0]!.dividendPlan.length).toBeGreaterThan(0);

      const icbc2026 = rows.find((row) => row.reportDate === '2026-05-07');
      if (icbc2026) {
        expect(icbc2026.cashDividendPerShare).toBeCloseTo(0.1689, 6);
        expect(icbc2026.exDividendDate).toBe('2026-05-13');
      }
    },
    45_000,
  );

  it(
    'returns ETF dividends for sh515080',
    async () => {
      const rows = await getDividendRecords('sh515080');
      expect(rows.length).toBeGreaterThan(0);
      expect(rows[0]!.code).toBe('sh515080');
      expect(rows[0]!.cashDividendPerShare).toBeTypeOf('number');
      expect(rows[0]!.cashDividendPerShare!).toBeGreaterThan(0);
    },
    45_000,
  );

  it(
    'returns ETF dividends for sh510300',
    async () => {
      const rows = await getDividendRecords('sh510300');
      expect(rows.length).toBeGreaterThan(0);
      expect(rows[0]!.cashDividendPerShare!).toBeGreaterThan(0);
    },
    45_000,
  );
});
