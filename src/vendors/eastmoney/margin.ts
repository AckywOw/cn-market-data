import type { StockMarginFinancingRecord } from '../../types.js';
import { type Fetcher, assignNumber, fetchJson, rawCode } from '../../common.js';

type FetchOptions = {
  fetcher?: Fetcher;
  limit?: number;
  timeoutMs?: number;
};

const DEFAULT_MARGIN_FINANCING_DAYS = 7;

export function buildEastMarginFinancingUrl(code: string, limit = DEFAULT_MARGIN_FINANCING_DAYS): string {
  const params = new URLSearchParams({
    columns: 'ALL',
    filter: `(SCODE="${rawCode(code)}")`,
    pageNumber: '1',
    pageSize: String(limit),
    reportName: 'RPTA_WEB_RZRQ_GGMX',
    sortColumns: 'DATE',
    sortTypes: '-1',
    source: 'WEB',
    client: 'WEB',
  });

  return `https://datacenter-web.eastmoney.com/api/data/v1/get?${params.toString()}`;
}

export function parseEastMarginFinancing(
  payload: unknown,
  code: string,
  limit = DEFAULT_MARGIN_FINANCING_DAYS,
): StockMarginFinancingRecord[] {
  const rows = (payload as { result?: { data?: unknown[] } }).result?.data;
  if (!Array.isArray(rows)) return [];

  return rows.slice(0, limit).map((row) => {
    const item = row as Record<string, unknown>;
    const record: StockMarginFinancingRecord = {
      code,
      rawCode: String(item.SCODE ?? rawCode(code)),
      name: String(item.SECNAME ?? ''),
      secuCode: String(item.SECUCODE ?? ''),
      tradeDate: String(item.DATE ?? '').slice(0, 10),
    };

    assignNumber(record, 'financingBalance', item.RZYE);
    assignNumber(record, 'financingBuyAmount', item.RZMRE);
    assignNumber(record, 'financingRepayAmount', item.RZCHE);
    assignNumber(record, 'financingNetBuyAmount', item.RZJME);
    assignNumber(record, 'financingBalanceRatio', item.RZYEZB);
    assignNumber(record, 'securitiesLendingVolume', item.RQYL);
    assignNumber(record, 'securitiesLendingBalance', item.RQYE);
    assignNumber(record, 'securitiesLendingSellVolume', item.RQMCL);
    assignNumber(record, 'securitiesLendingRepayVolume', item.RQCHL);
    assignNumber(record, 'securitiesLendingNetSellVolume', item.RQJMG);
    assignNumber(record, 'marginBalance', item.RZRQYE);
    assignNumber(record, 'closePrice', item.SPJ);
    assignNumber(record, 'changePct', item.ZDF);
    assignNumber(record, 'circulatingMarketValue', item.SZ);
    assignNumber(record, 'financingBalanceGrowthRate', item.FIN_BALANCE_GR);

    return record;
  });
}

export async function fetchMarginFinancingRecords(
  code: string,
  options: FetchOptions = {},
): Promise<StockMarginFinancingRecord[]> {
  const fetcher = options.fetcher ?? fetch;
  const limit = options.limit ?? DEFAULT_MARGIN_FINANCING_DAYS;
  if (!Number.isFinite(limit) || limit <= 0) return [];
  const payload = await fetchJson(fetcher, buildEastMarginFinancingUrl(code, limit), options.timeoutMs);
  return parseEastMarginFinancing(payload, code, limit);
}
