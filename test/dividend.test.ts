import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildEastFundDividendUrl,
  buildEastStockDividendUrl,
  parseEastFundDividends,
  parseEastStockDividends,
} from '../src/vendors/eastmoney/dividend.js';
import {
  getDividendRecords,
} from '../src/index.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('dividend URL builder', () => {
  it('builds East Money stock dividend URL with raw stock code', () => {
    const url = buildEastStockDividendUrl('sh601398');

    expect(url).toContain('datacenter-web.eastmoney.com/api/data/v1/get?');
    expect(url).toContain('reportName=RPT_SHAREBONUS_DET');
    expect(url).toContain('SECURITY_CODE%3D%22601398%22');
  });

  it('builds East Money fund dividend URL with raw ETF code', () => {
    const url = buildEastFundDividendUrl('sh510300');

    expect(url).toContain('datacenter.eastmoney.com/securities/api/data/v1/get?');
    expect(url).toContain('reportName=RPT_F10_FUND_DIVIDEND');
    expect(url).toContain('SECURITY_CODE%3D%22510300%22');
  });
});

describe('dividend parser', () => {
  it('normalizes stock rows to per-share cash dividend and filters non-distribution', () => {
    const payload = {
      result: {
        data: [
          {
            NOTICE_DATE: '2026-05-07 00:00:00',
            IMPL_PLAN_PROFILE: '10派1.689元(含税,扣税后1.5201元)',
            PRETAX_BONUS_RMB: 1.689,
            EX_DIVIDEND_DATE: '2026-05-13 00:00:00',
          },
          {
            NOTICE_DATE: '2023-08-31 00:00:00',
            IMPL_PLAN_PROFILE: '利润不分配',
            PRETAX_BONUS_RMB: null,
            EX_DIVIDEND_DATE: null,
          },
          {
            NOTICE_DATE: '2024-04-01 00:00:00',
            IMPL_PLAN_PROFILE: '10送1股派20元',
            PRETAX_BONUS_RMB: 20,
            EX_DIVIDEND_DATE: null,
          },
        ],
      },
    };

    expect(parseEastStockDividends(payload, 'sh601398')).toEqual([
      {
        code: 'sh601398',
        reportDate: '2026-05-07',
        dividendPlan: '10派1.689元(含税,扣税后1.5201元)',
        exDividendDate: '2026-05-13',
        cashDividendPerShare: 0.1689,
      },
      {
        code: 'sh601398',
        reportDate: '2024-04-01',
        dividendPlan: '10送1股派20元',
        exDividendDate: null,
        cashDividendPerShare: 2,
      },
    ]);
  });

  it('normalizes fund rows to per-unit cash dividend', () => {
    const payload = {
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
    };

    expect(parseEastFundDividends(payload, 'sh510300')).toEqual([
      {
        code: 'sh510300',
        reportDate: '2026-01-12',
        dividendPlan: '0.1230元',
        exDividendDate: '2026-01-19',
        cashDividendPerShare: 0.123,
      },
    ]);
  });
});

describe('dividend fetcher', () => {
  it('loads stock dividends from East Money and skips fund lookup when stock hits', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      Response.json({
        result: {
          data: [
            {
              NOTICE_DATE: '2026-05-07 00:00:00',
              IMPL_PLAN_PROFILE: '10派1.689元(含税,扣税后1.5201元)',
              PRETAX_BONUS_RMB: 1.689,
              EX_DIVIDEND_DATE: '2026-05-13 00:00:00',
            },
          ],
        },
      }),
    );

    await expect(getDividendRecords('sh601398', { fetcher })).resolves.toEqual([
      {
        code: 'sh601398',
        reportDate: '2026-05-07',
        dividendPlan: '10派1.689元(含税,扣税后1.5201元)',
        exDividendDate: '2026-05-13',
        cashDividendPerShare: 0.1689,
      },
    ]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(String(fetcher.mock.calls[0][0])).toContain('RPT_SHAREBONUS_DET');
  });

  it('falls back to fund dividends when stock report is empty', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ result: { data: [] } }))
      .mockResolvedValueOnce(
        Response.json({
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

    await expect(getDividendRecords('sh510300', { fetcher })).resolves.toEqual([
      {
        code: 'sh510300',
        reportDate: '2026-01-12',
        dividendPlan: '0.1230元',
        exDividendDate: '2026-01-19',
        cashDividendPerShare: 0.123,
      },
    ]);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(String(fetcher.mock.calls[1][0])).toContain('RPT_F10_FUND_DIVIDEND');
  });
});
