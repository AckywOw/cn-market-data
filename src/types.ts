export type Frequency = '1d' | '1w' | '1M' | '1m' | '5m' | '15m' | '30m' | '60m';

export type KlineBar = {
  time: string;
  open: number;
  close: number;
  high: number;
  low: number;
  volume: number;
};

export type OrderBookLevel = {
  /** 档位序号，1 表示最优一档，5 表示第五档。 */
  level: number;
  /** 挂单价格，单位：元。 */
  price: number;
  /** 挂单数量，单位：股。 */
  volume: number;
};

export type StockOrderBook = {
  /** 股票代码，使用项目内部格式，例如 sh600519、sz000001。 */
  code: string;
  /** 股票简称，来自行情源。 */
  shortName: string;
  /** 卖盘五档，按卖一到卖五排列。 */
  asks: OrderBookLevel[];
  /** 买盘五档，按买一到买五排列。 */
  bids: OrderBookLevel[];
};

export type StockTradeTick = {
  /** 股票代码，使用项目内部格式，例如 sh600519、sz000001。 */
  code: string;
  /** 成交时间；百度源为北京时间完整时间，腾讯降级源可能只有 HH:mm:ss。 */
  tradeTime: string;
  /** 成交价格，单位：元。 */
  price: number;
  /** 成交数量，单位：股。 */
  volume: number;
  /** 买卖方向标记，保留源数据值，例如 B/S 或源站返回的方向码。 */
  bsType: string;
};

export type CapitalFlowPoint = {
  /** 股票代码，使用项目内部格式，例如 sh600519、sz000001。 */
  code: string;
  /** 分钟资金流时间，格式通常为 YYYY-MM-DD HH:mm。 */
  tradeTime: string;
  /** 主力净流入，单位：元。 */
  mainNetInflow: number;
  /** 小单净流入，单位：元。 */
  smallNetInflow: number;
  /** 中单净流入，单位：元。 */
  mediumNetInflow: number;
  /** 大单净流入，单位：元。 */
  largeNetInflow: number;
  /** 超大单净流入，单位：元。 */
  maxNetInflow: number;
};

export type DailyCapitalFlowPoint = {
  /** 股票代码，使用项目内部格式，例如 sh600519、sz000001。 */
  code: string;
  /** 交易日期，格式为 YYYY-MM-DD。 */
  tradeDate: string;
  /** 主力净流入，单位：元。 */
  mainNetInflow: number;
  /** 小单净流入，单位：元。 */
  smallNetInflow: number;
  /** 中单净流入，单位：元。 */
  mediumNetInflow: number;
  /** 大单净流入，单位：元。 */
  largeNetInflow: number;
  /** 超大单净流入，单位：元。 */
  maxNetInflow: number;
};

export type StockMarginFinancingRecord = {
  /** 股票代码，使用项目内部格式，例如 sh600519、sz000001。 */
  code: string;
  /** 东方财富原始 6 位证券代码，例如 600519。 */
  rawCode: string;
  /** 证券名称。 */
  name: string;
  /** 东方财富证券代码，带交易所后缀，例如 600519.SH。 */
  secuCode: string;
  /** 交易日期，格式为 YYYY-MM-DD。 */
  tradeDate: string;
  /** 融资余额，单位：元。 */
  financingBalance?: number;
  /** 融资买入额，单位：元。 */
  financingBuyAmount?: number;
  /** 融资偿还额，单位：元。 */
  financingRepayAmount?: number;
  /** 融资净买入额，单位：元。 */
  financingNetBuyAmount?: number;
  /** 融资余额占流通市值比，单位：%。 */
  financingBalanceRatio?: number;
  /** 融券余量，单位：股。 */
  securitiesLendingVolume?: number;
  /** 融券余额，单位：元。 */
  securitiesLendingBalance?: number;
  /** 融券卖出量，单位：股。 */
  securitiesLendingSellVolume?: number;
  /** 融券偿还量，单位：股。 */
  securitiesLendingRepayVolume?: number;
  /** 融券净卖出量，单位：股。 */
  securitiesLendingNetSellVolume?: number;
  /** 融资融券余额合计，单位：元。 */
  marginBalance?: number;
  /** 收盘价，单位：元。 */
  closePrice?: number;
  /** 涨跌幅，单位：%。 */
  changePct?: number;
  /** 流通市值，单位：元。 */
  circulatingMarketValue?: number;
  /** 融资余额增长率，单位：%。 */
  financingBalanceGrowthRate?: number;
};

export type StockDividendRecord = {
  /** 股票/ETF 代码，使用项目内部格式，例如 sh600519、sh510300。 */
  code: string;
  /** 分红公告日，格式通常为 YYYY-MM-DD。 */
  reportDate: string;
  /** 分红方案原文，例如 10派1.689元(含税,扣税后1.5201元)、0.1230元。 */
  dividendPlan: string;
  /** 除权除息日；源数据为 -- 或缺失时返回 null。 */
  exDividendDate: string | null;
  /**
   * 每股/每份现金股息（元，含税）。
   * 券商税前到账口径：持仓数量 × cashDividendPerShare。
   * 无现金派息时为 null。
   */
  cashDividendPerShare: number | null;
};
