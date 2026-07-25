import { describe, expect, it, vi } from 'vitest';
import {
  buildSinaKlineUrl,
  parseSinaBars,
} from '../src/vendors/sina/kline.js';
import {
  buildTencentDayUrl,
  buildTencentMinuteUrl,
  parseTencentDayBars,
  parseTencentMinuteBars,
} from '../src/vendors/tencent/kline.js';
import {
  getKlineBars,
} from '../src/index.js';

describe('market kline URL builders', () => {
  it('builds Sina day K-line URL with scale mapping', () => {
    expect(buildSinaKlineUrl('sh600519', '1d', 120)).toContain(
      'symbol=sh600519&scale=240&ma=5&datalen=120',
    );
  });

  it('builds Tencent day and minute URLs', () => {
    expect(buildTencentDayUrl('sh600519', '1d', 10)).toContain('param=sh600519,day,,,10,qfq');
    expect(buildTencentMinuteUrl('sh600519', '15m', 20)).toContain('param=sh600519,m15,,20');
  });
});

describe('market kline parsers', () => {
  it('parses Sina K-line objects into normalized bars', () => {
    const bars = parseSinaBars([
      { day: '2026-01-05', open: '10.1', high: '11.2', low: '9.9', close: '10.8', volume: '12345' },
    ]);

    expect(bars).toEqual([
      { time: '2026-01-05', open: 10.1, high: 11.2, low: 9.9, close: 10.8, volume: 12345 },
    ]);
  });

  it('parses Tencent day and minute payloads', () => {
    expect(parseTencentDayBars({ data: { sh600519: { qfqday: [['2026-01-05', '10', '11', '12', '9', '100']] } } }, 'sh600519', 'day')).toEqual([
      { time: '2026-01-05', open: 10, close: 11, high: 12, low: 9, volume: 100 },
    ]);

    expect(parseTencentMinuteBars({ data: { sh600519: { m15: [['2026-01-05 10:00', '10', '11', '12', '9', '100', '', '']], qt: { sh600519: ['', '', '', '11.5'] } } } }, 'sh600519', 15)).toEqual([
      { time: '2026-01-05 10:00', open: 10, close: 11.5, high: 12, low: 9, volume: 100 },
    ]);
  });
});

describe('getKlineBars', () => {
  it('falls back from Sina to Tencent for daily bars', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, text: async () => 'fail' })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { sh600519: { qfqday: [['2026-01-05', '10', '11', '12', '9', '100']] } } }),
      });

    const bars = await getKlineBars('sh600519', { frequency: '1d', count: 1, fetcher });

    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(bars[0].close).toBe(11);
  });
});
