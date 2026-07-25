import { describe, expect, it, vi } from 'vitest';
import {
  getDailyCapitalFlow,
  getDividendRecords,
  getKlineBars,
  getMarginFinancingRecords,
  getMinuteCapitalFlow,
  getOrderBook,
  getTradeTicks,
} from '../src/index.js';

function jsonResponse(payload: unknown, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 500,
    json: async () => payload,
    text: async () => JSON.stringify(payload),
    arrayBuffer: async () => new TextEncoder().encode(JSON.stringify(payload)).buffer,
  } as unknown as Response;
}

describe('Facade contract — invalid codes never hit network', () => {
  const fetcher = vi.fn(async () => {
    throw new Error('network must not be called');
  });

  it.each([
    ['getKlineBars', () => getKlineBars('hk00700', { fetcher })],
    ['getOrderBook', () => getOrderBook('600519', { fetcher })],
    ['getTradeTicks', () => getTradeTicks('SH', { fetcher })],
    ['getMinuteCapitalFlow', () => getMinuteCapitalFlow('hk00700', { fetcher })],
    ['getDailyCapitalFlow', () => getDailyCapitalFlow('sz', { fetcher })],
    ['getMarginFinancingRecords', () => getMarginFinancingRecords('sh60139', { fetcher })],
    ['getDividendRecords', () => getDividendRecords('usAAPL', { fetcher })],
  ] as const)('%s rejects bad code', async (_name, invoke) => {
    await expect(invoke()).rejects.toThrow(/unsupported market code/);
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe('Facade contract — getKlineBars', () => {
  it('uses Sina when it succeeds', async () => {
    const fetcher = vi.fn(async () =>
      jsonResponse([{ day: '2026-01-05', open: '10', high: '11', low: '9', close: '10.5', volume: '1000' }]),
    );

    const bars = await getKlineBars('SH600519', { frequency: '1d', count: 1, fetcher });

    expect(bars).toEqual([
      { time: '2026-01-05', open: 10, high: 11, low: 9, close: 10.5, volume: 1000 },
    ]);
    expect(String(fetcher.mock.calls[0][0])).toContain('finance.sina.com.cn');
  });

  it('falls back to Tencent day bars when Sina fails', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(null, false))
      .mockResolvedValueOnce(
        jsonResponse({
          data: { sh600519: { qfqday: [['2026-01-06', '10', '11', '12', '9', '100']] } },
        }),
      );

    const bars = await getKlineBars('sh600519', { frequency: '1d', count: 1, fetcher });

    expect(bars[0]?.close).toBe(11);
    expect(String(fetcher.mock.calls[1][0])).toContain('fqkline');
  });

  it('uses Tencent minute endpoint for 1m', async () => {
    const fetcher = vi.fn(async () =>
      jsonResponse({
        data: {
          sh600519: {
            m1: [['2026-01-05 10:00', '10', '11', '12', '9', '100', '', '']],
            qt: { sh600519: ['', '', '', '11'] },
          },
        },
      }),
    );

    const bars = await getKlineBars('sh600519', { frequency: '1m', count: 1, fetcher });

    expect(bars).toHaveLength(1);
    expect(String(fetcher.mock.calls[0][0])).toContain('mkline');
  });
});

describe('Facade contract — getOrderBook / getTradeTicks', () => {
  it('returns Tencent order book when available', async () => {
    // ASCII name: Tencent order-book path decodes body as GBK.
    const text =
      'v_sh600519="1~Maotai~600519~10.13~9.82~9.82~545608~302942~242666~10.12~1000~10.11~471~10.10~2083~10.09~989~10.08~632~10.13~2544~10.14~2794~10.15~3149~10.16~2103~10.17~1430~~20230913155915~0.31~3.16~10.23~9.82~10.13/545608/551678149~545608~55168~2.37~5.10~~10.23~9.82~4.18~233.15~234.39~1.08~10.80~8.84~1.05~-6845~10.11~5.25~4.09~~~1.16~55167.8149~0.0000~0~~GP-A~1.91~1.81~8.59~19.02~6.34~13.52~7.21~19.60~31.56~34.53~2301581075~2313866675~-39.81~-4.70~2301581075~~~";';
    const fetcher = vi.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => text,
      arrayBuffer: async () => new TextEncoder().encode(text).buffer,
    }));

    const book = await getOrderBook('sh600519', { fetcher: fetcher as unknown as typeof fetch });

    expect(book.code).toBe('sh600519');
    expect(book.shortName).toBe('Maotai');
    expect(book.asks).toHaveLength(5);
    expect(book.bids).toHaveLength(5);
    expect(book.asks[0]).toEqual({ level: 1, price: 10.13, volume: 254400 });
  });

  it('throws when neither vendor has order book data', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 500, text: async () => '', arrayBuffer: async () => new ArrayBuffer(0) })
      .mockResolvedValueOnce(jsonResponse({ Result: null }));

    await expect(getOrderBook('sh600519', { fetcher })).rejects.toThrow(/没有五档行情数据/);
  });

  it('honors trade tick limit', async () => {
    const detailinfos = Array.from({ length: 10 }, (_, index) => [
      String(1718755200 + index * 60),
      String(index + 1),
      '10',
      'unused',
      'B',
      '09:01',
    ]);
    const fetcher = vi.fn(async () => jsonResponse({ Result: { detailinfos } }));

    const ticks = await getTradeTicks('sh600519', { fetcher, limit: 3 });

    expect(ticks).toHaveLength(3);
    expect(ticks[0]?.volume).toBe(8);
    expect(ticks.at(-1)?.volume).toBe(10);
  });
});

describe('Facade contract — capital flow / margin / dividend', () => {
  it('limits minute and daily capital flow', async () => {
    const minuteLines = Array.from({ length: 10 }, (_, i) => `2024-06-19 10:${String(i).padStart(2, '0')},${i},2,3,4,5`);
    const dailyLines = Array.from({ length: 10 }, (_, i) => `2024-06-${String(i + 1).padStart(2, '0')},${i},2,3,4,5`);
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ data: { klines: minuteLines } }))
      .mockResolvedValueOnce(jsonResponse({ data: { klines: dailyLines } }));

    await expect(getMinuteCapitalFlow('sh600519', { fetcher, limit: 4 })).resolves.toHaveLength(4);
    await expect(getDailyCapitalFlow('sh600519', { fetcher, limit: 2, startDate: '2024-06-01' })).resolves.toHaveLength(2);
  });

  it('returns empty dividends when both stock and fund reports are empty', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ result: { data: [] } }))
      .mockResolvedValueOnce(jsonResponse({ result: { data: [] } }));

    await expect(getDividendRecords('sh515080', { fetcher })).resolves.toEqual([]);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('uses fund dividend path when stock report is empty', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ result: { data: [] } }))
      .mockResolvedValueOnce(
        jsonResponse({
          result: {
            data: [
              {
                NOTICE_DATE: '2026-01-12 00:00:00',
                UNIT_DIVIDEND: '0.1230元',
                DIVIDEND: '0.1230',
                EXCHANGE_EXDIVIDENDDATE: '2026-01-19 00:00:00',
              },
            ],
          },
        }),
      );

    const rows = await getDividendRecords('sh510300', { fetcher });

    expect(rows[0]?.cashDividendPerShare).toBe(0.123);
    expect(String(fetcher.mock.calls[1][0])).toContain('RPT_F10_FUND_DIVIDEND');
  });

  it('limits margin financing records', async () => {
    const data = Array.from({ length: 10 }, (_, index) => ({
      DATE: `2026-04-${String(index + 1).padStart(2, '0')} 00:00:00`,
      SCODE: '600519',
      SECNAME: '贵州茅台',
      SECUCODE: '600519.SH',
      RZYE: index,
    }));
    const fetcher = vi.fn(async () => jsonResponse({ result: { data } }));

    const rows = await getMarginFinancingRecords('sh600519', { fetcher, limit: 3 });

    expect(rows).toHaveLength(3);
    expect(String(fetcher.mock.calls[0][0])).toContain('pageSize=3');
  });
});
