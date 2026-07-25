import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildEastMarginFinancingUrl,
  parseEastMarginFinancing,
} from '../src/vendors/eastmoney/margin.js';
import {
  getMarginFinancingRecords,
} from '../src/index.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('margin financing URL builder', () => {
  it('builds Eastmoney single-stock margin financing URL with 7 trading days by default', () => {
    const url = buildEastMarginFinancingUrl('sh600519');

    expect(url).toContain('reportName=RPTA_WEB_RZRQ_GGMX');
    expect(url).toContain('pageSize=7');
    expect(url).toContain('sortColumns=DATE');
    expect(url).toContain('sortTypes=-1');
    expect(decodeURIComponent(url)).toContain('filter=(SCODE="600519")');
  });

  it('allows overriding Eastmoney page size with limit', () => {
    expect(buildEastMarginFinancingUrl('sh600519', 30)).toContain('pageSize=30');
  });
});

describe('margin financing parser', () => {
  it('normalizes Eastmoney fields into camelCase records', () => {
    const payload = {
      result: {
        data: [
          {
            DATE: '2026-04-30 00:00:00',
            SCODE: '600519',
            SECNAME: '贵州茅台',
            SECUCODE: '600519.SH',
            RZYE: 17972061262,
            RZMRE: 656166668,
            RZCHE: 504313997,
            RZJME: 151852671,
            RZYEZB: 1.0363726,
            RQYL: 92730,
            RQYE: 128411576.7,
            RQMCL: 4700,
            RQCHL: 2390,
            RQJMG: 2310,
            RZRQYE: 18100472838.7,
            SPJ: 1384.79,
            ZDF: -1.169,
            SZ: 1734131271029.85,
            FIN_BALANCE_GR: 0.852137438277,
          },
        ],
      },
    };

    expect(parseEastMarginFinancing(payload, 'sh600519')).toEqual([
      {
        code: 'sh600519',
        rawCode: '600519',
        name: '贵州茅台',
        secuCode: '600519.SH',
        tradeDate: '2026-04-30',
        financingBalance: 17972061262,
        financingBuyAmount: 656166668,
        financingRepayAmount: 504313997,
        financingNetBuyAmount: 151852671,
        financingBalanceRatio: 1.0363726,
        securitiesLendingVolume: 92730,
        securitiesLendingBalance: 128411576.7,
        securitiesLendingSellVolume: 4700,
        securitiesLendingRepayVolume: 2390,
        securitiesLendingNetSellVolume: 2310,
        marginBalance: 18100472838.7,
        closePrice: 1384.79,
        changePct: -1.169,
        circulatingMarketValue: 1734131271029.85,
        financingBalanceGrowthRate: 0.852137438277,
      },
    ]);
  });

  it('returns at most 7 records by default', async () => {
    const data = Array.from({ length: 10 }, (_, index) => ({
      DATE: `2026-04-${String(index + 1).padStart(2, '0')} 00:00:00`,
      SCODE: '600519',
      SECNAME: '贵州茅台',
      SECUCODE: '600519.SH',
      RZYE: index,
    }));
    const fetcher = vi.fn().mockResolvedValue(Response.json({ result: { data } }));

    const records = await getMarginFinancingRecords('sh600519', { fetcher });

    expect(records).toHaveLength(7);
  });

  it('allows overriding margin financing limit', async () => {
    const data = Array.from({ length: 10 }, (_, index) => ({
      DATE: `2026-04-${String(index + 1).padStart(2, '0')} 00:00:00`,
      SCODE: '600519',
      SECNAME: '贵州茅台',
      SECUCODE: '600519.SH',
      RZYE: index,
    }));
    const fetcher = vi.fn().mockResolvedValue(Response.json({ result: { data } }));

    const records = await getMarginFinancingRecords('sh600519', { fetcher, limit: 3 });

    expect(records).toHaveLength(3);
  });
});
