import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildBaiduQuotationUrl,
  parseBaiduOrderBook,
  parseBaiduTradeTicks,
} from '../src/vendors/baidu/quotation.js';
import {
  buildEastDailyCapitalFlowUrl,
  buildEastMinuteCapitalFlowUrl,
  parseEastDailyCapitalFlow,
  parseEastMinuteCapitalFlow,
} from '../src/vendors/eastmoney/capital-flow.js';
import {
  buildTencentOrderBookUrl,
  parseTencentOrderBook,
  parseTencentTradeTicks,
} from '../src/vendors/tencent/realtime.js';
import {
  getDailyCapitalFlow,
  getMinuteCapitalFlow,
  getOrderBook,
  getTradeTicks,
} from '../src/index.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('market detail URL builders', () => {
  it('builds Tencent, Baidu, and Eastmoney URLs from prefixed stock codes', () => {
    expect(buildTencentOrderBookUrl('sh600519')).toContain('q=sh600519');
    expect(buildBaiduQuotationUrl('sh600519')).toContain('code=600519');
    expect(buildEastMinuteCapitalFlowUrl('sh600519')).toContain('secid=1.600519');
    expect(buildEastDailyCapitalFlowUrl('sz000001')).toContain('secid=0.000001');
  });
});

describe('order book parsers', () => {
  it('parses Tencent order book text into level arrays', () => {
    const text =
      '_sh600519="1~贵州茅台~600519~10.13~9.82~9.82~545608~302942~242666~10.12~1000~10.11~471~10.10~2083~10.09~989~10.08~632~10.13~2544~10.14~2794~10.15~3149~10.16~2103~10.17~1430~~20230913155915~0.31~3.16~10.23~9.82~10.13/545608/551678149~545608~55168~2.37~5.10~~10.23~9.82~4.18~233.15~234.39~1.08~10.80~8.84~1.05~-6845~10.11~5.25~4.09~~~1.16~55167.8149~0.0000~0~~GP-A~1.91~1.81~8.59~19.02~6.34~13.52~7.21~19.60~31.56~34.53~2301581075~2313866675~-39.81~-4.70~2301581075~~~";';

    expect(parseTencentOrderBook(text, 'sh600519')).toEqual({
      code: 'sh600519',
      shortName: '贵州茅台',
      asks: [
        { level: 1, price: 10.13, volume: 254400 },
        { level: 2, price: 10.14, volume: 279400 },
        { level: 3, price: 10.15, volume: 314900 },
        { level: 4, price: 10.16, volume: 210300 },
        { level: 5, price: 10.17, volume: 143000 },
      ],
      bids: [
        { level: 1, price: 10.12, volume: 100000 },
        { level: 2, price: 10.11, volume: 47100 },
        { level: 3, price: 10.1, volume: 208300 },
        { level: 4, price: 10.09, volume: 98900 },
        { level: 5, price: 10.08, volume: 63200 },
      ],
    });
  });

  it('parses Baidu order book JSON using adata level ordering', () => {
    const payload = {
      Result: {
        basicinfos: { name: '贵州茅台' },
        askinfos: [
          { askprice: '10.17', askvolume: '143000' },
          { askprice: '10.16', askvolume: '210300' },
          { askprice: '10.15', askvolume: '314900' },
          { askprice: '10.14', askvolume: '279400' },
          { askprice: '10.13', askvolume: '254400' },
        ],
        buyinfos: [
          { bidprice: '10.12', bidvolume: '100000' },
          { bidprice: '10.11', bidvolume: '47100' },
          { bidprice: '10.10', bidvolume: '208300' },
          { bidprice: '10.09', bidvolume: '98900' },
          { bidprice: '10.08', bidvolume: '63200' },
        ],
      },
    };

    expect(parseBaiduOrderBook(payload, 'sh600519')?.asks[0]).toEqual({ level: 1, price: 10.13, volume: 254400 });
    expect(parseBaiduOrderBook(payload, 'sh600519')?.bids[4]).toEqual({ level: 5, price: 10.08, volume: 63200 });
  });
});

describe('trade tick parsers', () => {
  it('parses Baidu trade tick JSON', () => {
    const payload = {
      Result: {
        detailinfos: [
          ['1718758860', '100', '10.12', 'unused', 'B', '09:01'],
          ['1718758920', '200', '10.11', 'unused', 'S', '09:02'],
        ],
      },
    };

    expect(parseBaiduTradeTicks(payload, 'sh600519')).toEqual([
      { code: 'sh600519', tradeTime: '2024-06-19 09:01:00', price: 10.12, volume: 100, bsType: 'B' },
      { code: 'sh600519', tradeTime: '2024-06-19 09:02:00', price: 10.11, volume: 200, bsType: 'S' },
    ]);
  });

  it('parses Tencent trade tick text without eval', () => {
    const text = 'v_detail_data_sh600519=["","1/09:30:00/10.10/0/100/0/B|2/09:31:00/10.12/0/200/0/S"];';

    expect(parseTencentTradeTicks(text, 'sh600519')).toEqual([
      { code: 'sh600519', tradeTime: '09:30:00', price: 10.1, volume: 100, bsType: 'B' },
      { code: 'sh600519', tradeTime: '09:31:00', price: 10.12, volume: 200, bsType: 'S' },
    ]);
  });

  it('limits trade ticks to the latest 60 records by default', async () => {
    const detailinfos = Array.from({ length: 70 }, (_, index) => [
      String(1718755200 + index * 60),
      String(index + 1),
      '10',
      'unused',
      'B',
      '09:01',
    ]);
    const fetcher = vi.fn().mockResolvedValue(Response.json({ Result: { detailinfos } }));

    const ticks = await getTradeTicks('sh600519', { fetcher });

    expect(ticks).toHaveLength(60);
    expect(ticks[0].volume).toBe(11);
    expect(ticks.at(-1)?.volume).toBe(70);
  });

  it('allows overriding trade tick limit', async () => {
    const detailinfos = Array.from({ length: 10 }, (_, index) => [
      String(1718755200 + index * 60),
      String(index + 1),
      '10',
      'unused',
      'B',
      '09:01',
    ]);
    const fetcher = vi.fn().mockResolvedValue(Response.json({ Result: { detailinfos } }));

    const ticks = await getTradeTicks('sh600519', { fetcher, limit: 3 });

    expect(ticks).toHaveLength(3);
    expect(ticks[0].volume).toBe(8);
    expect(ticks.at(-1)?.volume).toBe(10);
  });
});

describe('capital flow parsers', () => {
  it('parses Eastmoney minute capital flow lines', () => {
    const payload = {
      data: {
        klines: ['2024-06-19 09:31,-1943532.0,2710159.0,-766627.0,-5901648.0,3958116.0'],
      },
    };

    expect(parseEastMinuteCapitalFlow(payload, 'sh600519')).toEqual([
      {
        code: 'sh600519',
        tradeTime: '2024-06-19 09:31',
        mainNetInflow: -1943532,
        smallNetInflow: 2710159,
        mediumNetInflow: -766627,
        largeNetInflow: -5901648,
        maxNetInflow: 3958116,
      },
    ]);
  });

  it('parses and filters Eastmoney daily capital flow lines', () => {
    const payload = {
      data: {
        klines: [
          '2024-06-18,1,2,3,4,5,-9.72,7.99,1.73,-2.23,-7.49',
          '2024-06-19,6,7,8,9,10,-9.72,7.99,1.73,-2.23,-7.49',
        ],
      },
    };

    expect(parseEastDailyCapitalFlow(payload, 'sh600519', { startDate: '2024-06-19' })).toEqual([
      {
        code: 'sh600519',
        tradeDate: '2024-06-19',
        mainNetInflow: 6,
        smallNetInflow: 7,
        mediumNetInflow: 8,
        largeNetInflow: 9,
        maxNetInflow: 10,
      },
    ]);
  });

  it('limits capital flow points to the latest defaults', async () => {
    const minuteLines = Array.from({ length: 70 }, (_, index) => `2024-06-19 10:${String(index).padStart(2, '0')},${index},2,3,4,5`);
    const dailyLines = Array.from({ length: 40 }, (_, index) => `2024-06-${String(index + 1).padStart(2, '0')},${index},2,3,4,5`);
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ data: { klines: minuteLines } }))
      .mockResolvedValueOnce(Response.json({ data: { klines: dailyLines } }));

    const minuteFlow = await getMinuteCapitalFlow('sh600519', { fetcher });
    const dailyFlow = await getDailyCapitalFlow('sh600519', { fetcher });

    expect(minuteFlow).toHaveLength(60);
    expect(minuteFlow[0].mainNetInflow).toBe(10);
    expect(dailyFlow).toHaveLength(30);
    expect(dailyFlow[0].tradeDate).toBe('2024-06-11');
  });

  it('allows overriding capital flow limits', async () => {
    const minuteLines = Array.from({ length: 10 }, (_, index) => `2024-06-19 10:${String(index).padStart(2, '0')},${index},2,3,4,5`);
    const dailyLines = Array.from({ length: 10 }, (_, index) => `2024-06-${String(index + 1).padStart(2, '0')},${index},2,3,4,5`);
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ data: { klines: minuteLines } }))
      .mockResolvedValueOnce(Response.json({ data: { klines: dailyLines } }));

    const minuteFlow = await getMinuteCapitalFlow('sh600519', { fetcher, limit: 4 });
    const dailyFlow = await getDailyCapitalFlow('sh600519', { fetcher, limit: 2 });

    expect(minuteFlow).toHaveLength(4);
    expect(minuteFlow[0].mainNetInflow).toBe(6);
    expect(dailyFlow).toHaveLength(2);
    expect(dailyFlow[0].tradeDate).toBe('2024-06-09');
  });
});

describe('market detail source fallback', () => {
  it('falls back from Tencent to Baidu for order book data', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 500 }))
      .mockResolvedValueOnce(
        Response.json({
          Result: {
            basicinfos: { name: '贵州茅台' },
            askinfos: [
              { askprice: '5', askvolume: '50' },
              { askprice: '4', askvolume: '40' },
              { askprice: '3', askvolume: '30' },
              { askprice: '2', askvolume: '20' },
              { askprice: '1', askvolume: '10' },
            ],
            buyinfos: [
              { bidprice: '0.9', bidvolume: '9' },
              { bidprice: '0.8', bidvolume: '8' },
              { bidprice: '0.7', bidvolume: '7' },
              { bidprice: '0.6', bidvolume: '6' },
              { bidprice: '0.5', bidvolume: '5' },
            ],
          },
        }),
      );

    const orderBook = await getOrderBook('sh600519', { fetcher });

    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(orderBook.asks[0]).toEqual({ level: 1, price: 1, volume: 10 });
  });

  it('falls back from Baidu to Tencent for trade ticks', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ Result: null }))
      .mockResolvedValueOnce(new Response('v_detail_data_sh600519=["","1/09:30:00/10.10/0/100/0/B"];'));

    const ticks = await getTradeTicks('sh600519', { fetcher });

    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(ticks).toEqual([{ code: 'sh600519', tradeTime: '09:30:00', price: 10.1, volume: 100, bsType: 'B' }]);
  });

  it('loads Eastmoney capital flow endpoints', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ data: { klines: ['2024-06-19 09:31,1,2,3,4,5'] } }))
      .mockResolvedValueOnce(Response.json({ data: { klines: ['2024-06-19,1,2,3,4,5'] } }));

    await expect(getMinuteCapitalFlow('sh600519', { fetcher })).resolves.toHaveLength(1);
    await expect(getDailyCapitalFlow('sh600519', { fetcher })).resolves.toHaveLength(1);
  });
});
