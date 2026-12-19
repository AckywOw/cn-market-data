import type { StockDividendRecord } from '../../types.js';
import { type Fetcher, dateOnly, fetchJson, optionalNumber, rawCode } from '../../common.js';

type FetchOptions = {
  fetcher?: Fetcher;
  limit?: number;
  timeoutMs?: number;
};

const DEFAULT_DIVIDEND_LIMIT = 500;
const MAX_PAGE_SIZE = 500;

function normalizeDate(value: unknown): string | null {
  const text = String(value ?? '').trim();
  if (!text || text === '--') return null;
  return dateOnly(text);
}

function isNonDistributionPlan(plan: string): boolean {
  return plan.includes('不分配') || plan.includes('不派');
}

export function buildEastStockDividendUrl(code: string, pageSize = DEFAULT_DIVIDEND_LIMIT, pageNumber = 1): string {
  const params = new URLSearchParams({
    columns: 'ALL',
    filter: `(SECURITY_CODE="${rawCode(code)}")`,
    pageNumber: String(pageNumber),
    pageSize: String(pageSize),
    reportName: 'RPT_SHAREBONUS_DET',
    sortColumns: 'REPORT_DATE',
    sortTypes: '-1',
    source: 'WEB',
    client: 'WEB',
  });

  return `https://datacenter-web.eastmoney.com/api/data/v1/get?${params.toString()}`;
}

export function buildEastFundDividendUrl(code: string, pageSize = DEFAULT_DIVIDEND_LIMIT, pageNumber = 1): string {
  const params = new URLSearchParams({
    reportName: 'RPT_F10_FUND_DIVIDEND',
    columns: 'ALL',
    filter: `(SECURITY_CODE="${rawCode(code)}")`,
    pageNumber: String(pageNumber),
    pageSize: String(pageSize),
    sortTypes: '-1',
    sortColumns: 'NOTICE_DATE',
    source: 'HSF10',
    client: 'PC',
  });

  return `https://datacenter.eastmoney.com/securities/api/data/v1/get?${params.toString()}`;
}

export function parseEastStockDividends(payload: unknown, code: string): StockDividendRecord[] {
  const rows = (payload as { result?: { data?: unknown[] } | null }).result?.data;
  if (!Array.isArray(rows)) return [];

  return rows
    .map((row) => {
      const item = row as Record<string, unknown>;
      const dividendPlan = String(item.IMPL_PLAN_PROFILE ?? '').trim();
      const pretaxPer10 = optionalNumber(item.PRETAX_BONUS_RMB);
      return {
        code,
        reportDate: normalizeDate(item.NOTICE_DATE) ?? '',
        dividendPlan,
        exDividendDate: normalizeDate(item.EX_DIVIDEND_DATE),
        cashDividendPerShare: pretaxPer10 === undefined ? null : pretaxPer10 / 10,
      };
    })
    .filter((record) => record.reportDate && record.dividendPlan && !isNonDistributionPlan(record.dividendPlan));
}

export function parseEastFundDividends(payload: unknown, code: string): StockDividendRecord[] {
  const rows = (payload as { result?: { data?: unknown[] } | null }).result?.data;
  if (!Array.isArray(rows)) return [];

  return rows
    .map((row) => {
      const item = row as Record<string, unknown>;
      const perUnit = optionalNumber(item.DIVIDEND);
      const unitText = String(item.UNIT_DIVIDEND ?? '').trim();
      const dividendPlan = unitText || (perUnit === undefined ? '' : `每份派${perUnit}元`);
      return {
        code,
        reportDate: normalizeDate(item.NOTICE_DATE) ?? '',
        dividendPlan,
        exDividendDate: normalizeDate(item.EXCHANGE_EXDIVIDENDDATE),
        cashDividendPerShare: perUnit === undefined ? null : perUnit,
      };
    })
    .filter((record) => record.reportDate && record.dividendPlan && record.cashDividendPerShare !== null);
}

async function fetchDividendPages<T>(
  fetcher: Fetcher,
  buildUrl: (code: string, pageSize: number, pageNumber: number) => string,
  parse: (payload: unknown, code: string) => T[],
  code: string,
  limit: number,
  timeoutMs?: number,
): Promise<T[]> {
  const pageSize = Math.min(limit, MAX_PAGE_SIZE);
  const records: T[] = [];
  let totalPages = 1;
  let pageNumber = 1;

  do {
    const payload = await fetchJson(fetcher, buildUrl(code, pageSize, pageNumber), timeoutMs);
    const pages = (payload as { result?: { pages?: unknown } | null }).result?.pages;
    if (typeof pages === 'number' && Number.isFinite(pages)) totalPages = pages;
    records.push(...parse(payload, code));
    pageNumber += 1;
  } while (records.length < limit && pageNumber <= totalPages);

  return records.slice(0, limit);
}

export async function fetchDividendRecords(code: string, options: FetchOptions = {}): Promise<StockDividendRecord[]> {
  const fetcher = options.fetcher ?? fetch;
  const limit = options.limit ?? DEFAULT_DIVIDEND_LIMIT;
  if (!Number.isFinite(limit) || limit <= 0) return [];

  const stockRecords = await fetchDividendPages(
    fetcher,
    buildEastStockDividendUrl,
    parseEastStockDividends,
    code,
    limit,
    options.timeoutMs,
  );
  if (stockRecords.length > 0) return stockRecords;

  return fetchDividendPages(
    fetcher,
    buildEastFundDividendUrl,
    parseEastFundDividends,
    code,
    limit,
    options.timeoutMs,
  );
}
