# cn-market-data

[![npm version](https://img.shields.io/npm/v/cn-market-data.svg)](https://www.npmjs.com/package/cn-market-data)
[![npm downloads](https://img.shields.io/npm/dm/cn-market-data.svg)](https://www.npmjs.com/package/cn-market-data)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Node](https://img.shields.io/node/v/cn-market-data.svg)](https://nodejs.org/)

A-share / China ETF market data adapters for **Node.js** and **Cloudflare Workers** — a small, typed Facade over Sina, Tencent, Baidu and East Money public endpoints.

- **One stable Facade** — `getKlineBars`, `getOrderBook`, `getTradeTicks`, `getMinuteCapitalFlow`, `getDailyCapitalFlow`, `getMarginFinancingRecords`, `getDividendRecords`.
- **Typed end to end** — strict TypeScript, normalized DTOs, explicit option types.
- **Vendor fallback built in** — primary source fails or returns empty → automatic fallback where available.
- **Runtime agnostic** — uses standard `fetch` by default; inject a custom `fetcher` for Workers, proxying, throttling or testing.
- **No heavy dependencies** — zero runtime dependencies.

**Architecture:** [ARCHITECTURE.md](./ARCHITECTURE.md) · **Maintainer release steps:** [PUBLISHING.md](./PUBLISHING.md) · **Changelog:** [CHANGELOG.md](./CHANGELOG.md)

---

## Table of contents

- [Installation](#installation)
- [Quick start](#quick-start)
- [Features](#features)
- [Market scope](#market-scope)
- [Conventions](#conventions)
- [Rate limits & responsible use](#rate-limits--responsible-use)
- [Price adjustment (复权)](#price-adjustment-复权)
- [Error semantics](#error-semantics)
- [Facade API](#facade-api)
  - [`getKlineBars`](#getklinebarscode-options)
  - [`getOrderBook`](#getorderbookcode-options)
  - [`getTradeTicks`](#gettradetickscode-options)
  - [`getMinuteCapitalFlow`](#getminutecapitalflowcode-options)
  - [`getDailyCapitalFlow`](#getdailycapitalflowcode-options)
  - [`getMarginFinancingRecords`](#getmarginfinancingrecordscode-options)
  - [`getDividendRecords`](#getdividendrecordscode-options)
- [API overview](#api-overview)
- [Public surface](#public-surface)
- [Custom `fetcher` & timeouts](#custom-fetcher--timeouts)
- [Notes / limits](#notes--limits)
- [Development & testing](#development--testing)
- [Sponsor](#sponsor)
- [License](#license)

---

## Installation

```bash
npm install cn-market-data
```

Requires Node.js **>= 18** (global `fetch` / `AbortController`). Works in any runtime that provides a Fetch API–compatible `fetch`.

## Quick start

```ts
import {
  getKlineBars,
  getOrderBook,
  getDividendRecords,
} from 'cn-market-data';

// Daily OHLCV bars (Sina primary, Tencent qfq fallback)
const bars = await getKlineBars('sh601398', { frequency: '1d', count: 120 });
console.log(bars.at(-1));

// Five-level order book (Tencent primary, Baidu fallback)
const book = await getOrderBook('sh600519');
console.log(book.bids[0], book.asks[0]);

// Cash dividends for stocks and ETFs (East Money)
const dividends = await getDividendRecords('sh515080');
console.log(dividends[0]?.cashDividendPerShare);
```

## Features

| Feature | Details |
|---|---|
| **OHLCV bars** | `1d` / `1w` / `1M` / `1m` / `5m` / `15m` / `30m` / `60m` |
| **Real-time book & ticks** | Five-level order book, recent trade ticks |
| **Capital flow** | Intraday minute points and daily history |
| **Margin financing** | Daily margin financing / securities lending series |
| **Dividends** | Cash dividend history for both stocks and China-listed ETFs |
| **Validation** | Every Facade method validates and normalizes the market code before any network request |
| **Fallback** | Primary failure or empty payload transparently falls back to a secondary vendor |
| **Timeouts** | Per-request timeout (default **15 s**) via `AbortSignal` |
| **Extensible** | Custom `fetcher` option on every method |

## Market scope

| In scope | Out of scope |
|---|---|
| Shanghai / Shenzhen A-shares (`sh######`, `sz######`) | Hong Kong (`hk#####`) |
| China-listed ETFs on SH/SZ (e.g. `sh510300`, `sh515080`) | US / other overseas markets |
| | TradingView universe screening |

Facade entry points call `assertMarketCode()` first. Invalid codes throw immediately; they are never sent upstream.

## Conventions

| Item | Rule |
|---|---|
| Stock / ETF code | `sh######` / `sz######` only (case-insensitive; normalized to lowercase) |
| Currency | CNY yuan unless noted |
| Volume | Shares (股) for stocks; fund units (份) for ETF dividends |
| Timezone | Upstream times normalized to Asia/Shanghai where applicable |
| Custom runtime | Pass `fetcher` (same shape as `fetch`) for Workers / proxies / tests |
| Request timeout | `timeoutMs` per upstream request, default `15000` |

Upstream vendors are unofficial public endpoints. Expect rate limits and occasional schema drift — see [Rate limits & responsible use](#rate-limits--responsible-use).

---

## Rate limits & responsible use

This package does **not** include throttling, retries, or caching. Every call sends a direct request to public upstreams (Sina, Tencent, Baidu, East Money), which are not officially supported APIs:

- Burst traffic or high concurrency can trigger HTTP `429` / `403`, empty payloads, or temporary IP blocking.
- **East Money capital flow is the most fragile pair:** `getMinuteCapitalFlow` (`push2`) and `getDailyCapitalFlow` (`push2his`) close the TCP connection right after the TLS handshake (`UND_ERR_SOCKET: other side closed`) when hit with a few rapid requests, and stay throttled for a cool-down period. Cache results, keep these calls sequential with a multi-second gap, and back off on connection resets. There is no drop-in fallback for their five-bucket breakdown (`主力 / 小单 / 中单 / 大单 / 超大单`); other East Money data-center reports and Sina only expose partial fields.
- Fallback paths issue a **second request** when the primary fails or returns empty — a failing primary doubles upstream traffic.
- Rate-limit responses are not retried or surfaced separately; a failed primary silently falls through to the fallback (the final error keeps the primary failure as its `cause`).
- Each request is aborted after `timeoutMs` (default 15 s); a timeout on the primary still triggers the fallback request.

| API | Upstream requests per call |
|---|---|
| `getKlineBars` | 1; up to 2 when the primary fails (`1m` is always 1) |
| `getOrderBook` | 1; up to 2 when Tencent fails / returns empty |
| `getTradeTicks` | 1; up to 2 when Baidu fails / returns empty |
| `getMinuteCapitalFlow` | 1 |
| `getDailyCapitalFlow` | 1 |
| `getMarginFinancingRecords` | 1 |
| `getDividendRecords` | 1; 2 for ETFs / when stock report is empty; +1 per additional 500-row page when `limit > 500` |

**Recommendations**

- **Cache aggressively.** Order book / ticks / minute capital flow are intraday and can be cached for seconds; daily kline, daily capital flow, margin financing, and dividends change at most once per trading day.
- **Keep concurrency low.** Batch jobs should run serially or with a small concurrency limit, with a short delay between requests.
- **Back off on failure.** Retry `429` / `5xx` with exponential backoff and jitter, and avoid tight retry loops — they can extend an IP ban.
- **Throttle via `fetcher`.** All methods accept a custom `fetcher`, which is the natural place to add a rate limiter or queue:

```ts
import type { Fetcher } from 'cn-market-data';

const throttledFetcher: Fetcher = async (input, init) => {
  await new Promise((resolve) => setTimeout(resolve, 300)); // space out requests
  return fetch(input, init); // forward init so AbortSignal timeouts still work
};

const bars = await getKlineBars('sh600519', { fetcher: throttledFetcher });
```

> Always forward `init` in a custom `fetcher`; otherwise request timeouts (`timeoutMs`) will not abort the upstream request.

---

## Price adjustment (复权)

| Path | Adjustment |
|---|---|
| Day / week / month via **Sina** (primary) | Vendor default bars from `CN_MarketData.getKLineData` (not an explicit qfq/hfq switch) |
| Day / week / month via **Tencent** (fallback) | **前复权 (`qfq`)** — URL param ends with `,qfq` |
| Minute bars | Intraday raw prints; no historical adjustment |

If you need a guaranteed adjustment mode, prefer documenting which vendor path you hit, or pin behavior in your own layer.

---

## Error semantics

| API | Invalid code | Upstream / empty data |
|---|---|---|
| `assertMarketCode` | **throws** | — |
| `getKlineBars` | **throws** | Primary fails → fallback; if both fail, **throws** with both error messages (`cause` = primary error) |
| `getOrderBook` | **throws** | Both vendors empty → **throws** (`没有五档行情数据`, `cause` = primary error); fallback request fails → **throws** with both error messages |
| `getTradeTicks` | **throws** | Baidu empty → Tencent; may return `[]` or **throws** with both error messages if Tencent fails |
| `getMinuteCapitalFlow` | **throws** | Missing payload → **`[]`** |
| `getDailyCapitalFlow` | **throws** | Missing payload → **`[]`** |
| `getMarginFinancingRecords` | **throws** | Missing payload → **`[]`** |
| `getDividendRecords` | **throws** | No stock/fund rows → **`[]`** |

Error message formats:

| Situation | Error |
|---|---|
| Non-2xx upstream response | `request failed: <status> <url>` |
| Request exceeds `timeoutMs` | `request timed out after <ms>ms: <url>` (with abort error as `cause`) |
| Upstream returns non-JSON body | `invalid JSON response: <url>` (with parse error as `cause`) |
| Primary + fallback both fail | `<api> request failed for <code>: primary <err>; fallback <err>` (`cause` = primary error) |

`limit <= 0` (on limit-based APIs) resolves to `[]` without sending a request. Network / HTTP failures from `fetcher` generally **throw**.

---

## Facade API

These are the primary entry points. Prefer them over low-level `build*` / `parse*` helpers (which are not exported).

**Common options** accepted by every Facade method:

| Option | Type | Default | Description |
|---|---|---|---|
| `fetcher` | `Fetcher` | global `fetch` | Custom HTTP client; receives `(url, { signal })` |
| `timeoutMs` | `number` | `15000` | Per-request timeout in milliseconds |

### `getKlineBars(code, options?)`

OHLCV bars with vendor fallback.

| Option | Type | Default | Description |
|---|---|---|---|
| `frequency` | `'1d' \| '1w' \| '1M' \| '1m' \| '5m' \| '15m' \| '30m' \| '60m'` | `'1d'` | Bar interval |
| `count` | `number` | `10` | How many bars to request (upstream day bars ~1000 max) |
| `endDate` | `string` | `''` | Used by Tencent day fallback |

**Source strategy**

| Frequency | Primary | Fallback |
|---|---|---|
| `1d` / `1w` / `1M` | Sina (vendor default) | Tencent `fqkline` (**qfq** 前复权) |
| `1m` | Tencent | — |
| `5m` / `15m` / `30m` / `60m` | Sina | Tencent minute |

**Returns** `Promise<KlineBar[]>`

```ts
type KlineBar = {
  time: string;   // e.g. "2026-05-13" or "2026-05-13 10:00"
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};
```

```ts
import { getKlineBars } from 'cn-market-data';

const bars = await getKlineBars('sh601398', { frequency: '1d', count: 120 });
console.log(bars.at(-1));
```

---

### `getOrderBook(code, options?)`

Five-level order book.

**Source:** Tencent → Baidu fallback. Throws if neither has data.

**Returns** `Promise<StockOrderBook>`

```ts
type StockOrderBook = {
  code: string;
  shortName: string;
  asks: OrderBookLevel[]; // sell 1 → sell 5
  bids: OrderBookLevel[]; // buy 1 → buy 5
};

type OrderBookLevel = {
  level: number;  // 1 = best
  price: number;  // yuan
  volume: number; // shares
};
```

```ts
import { getOrderBook } from 'cn-market-data';

const book = await getOrderBook('sh600519');
console.log(book.bids[0], book.asks[0]);
```

---

### `getTradeTicks(code, options?)`

Recent trade ticks.

| Option | Type | Default | Description |
|---|---|---|---|
| `limit` | `number` | `60` | Latest N ticks; `<= 0` returns `[]` |

**Source:** Baidu → Tencent fallback.

**Returns** `Promise<StockTradeTick[]>` (latest `limit` ticks)

```ts
type StockTradeTick = {
  code: string;
  tradeTime: string; // Baidu: "YYYY-MM-DD HH:mm:ss"; Tencent fallback may be "HH:mm:ss"
  price: number;
  volume: number;
  bsType: string;    // e.g. "B" / "S" or vendor code
};
```

```ts
import { getTradeTicks } from 'cn-market-data';

const ticks = await getTradeTicks('sz000001', { limit: 20 });
```

---

### `getMinuteCapitalFlow(code, options?)`

Intraday capital-flow points (East Money).

| Option | Type | Default | Description |
|---|---|---|---|
| `limit` | `number` | `60` | Latest N points; `<= 0` returns `[]` |

**Returns** `Promise<CapitalFlowPoint[]>`

```ts
type CapitalFlowPoint = {
  code: string;
  tradeTime: string;      // usually "YYYY-MM-DD HH:mm"
  mainNetInflow: number;  // yuan
  smallNetInflow: number;
  mediumNetInflow: number;
  largeNetInflow: number;
  maxNetInflow: number;   // 超大单
};
```

```ts
import { getMinuteCapitalFlow } from 'cn-market-data';

const points = await getMinuteCapitalFlow('sh601398', { limit: 30 });
```

---

### `getDailyCapitalFlow(code, options?)`

Daily capital-flow history (East Money).

| Option | Type | Default | Description |
|---|---|---|---|
| `limit` | `number` | `30` | Latest N points after date filtering; `<= 0` returns `[]` |
| `startDate` | `string` | — | Inclusive filter `YYYY-MM-DD` |
| `endDate` | `string` | — | Inclusive filter `YYYY-MM-DD` |

**Returns** `Promise<DailyCapitalFlowPoint[]>`

```ts
type DailyCapitalFlowPoint = {
  code: string;
  tradeDate: string; // YYYY-MM-DD
  mainNetInflow: number;
  smallNetInflow: number;
  mediumNetInflow: number;
  largeNetInflow: number;
  maxNetInflow: number;
};
```

```ts
import { getDailyCapitalFlow } from 'cn-market-data';

const flow = await getDailyCapitalFlow('sh600519', {
  startDate: '2025-01-01',
  endDate: '2025-12-31',
  limit: 250,
});
```

---

### `getMarginFinancingRecords(code, options?)`

Margin financing / securities lending daily series (East Money).

| Option | Type | Default | Description |
|---|---|---|---|
| `limit` | `number` | `7` | Latest N trading days; `<= 0` returns `[]` |

**Returns** `Promise<StockMarginFinancingRecord[]>`

```ts
type StockMarginFinancingRecord = {
  code: string;
  rawCode: string;          // e.g. "600519"
  name: string;
  secuCode: string;         // e.g. "600519.SH"
  tradeDate: string;        // YYYY-MM-DD
  financingBalance?: number;
  financingBuyAmount?: number;
  financingRepayAmount?: number;
  financingNetBuyAmount?: number;
  financingBalanceRatio?: number;       // %
  securitiesLendingVolume?: number;
  securitiesLendingBalance?: number;
  securitiesLendingSellVolume?: number;
  securitiesLendingRepayVolume?: number;
  securitiesLendingNetSellVolume?: number;
  marginBalance?: number;
  closePrice?: number;
  changePct?: number;
  circulatingMarketValue?: number;
  financingBalanceGrowthRate?: number;
};
```

```ts
import { getMarginFinancingRecords } from 'cn-market-data';

const rows = await getMarginFinancingRecords('sh600519', { limit: 30 });
```

---

### `getDividendRecords(code, options?)`

Cash dividend history for **stocks and ETFs** (East Money).

| Option | Type | Default | Description |
|---|---|---|---|
| `limit` | `number` | `500` | Max records to return (paginated in 500-row upstream pages); `<= 0` returns `[]` |

**Lookup order**

1. Stock share-bonus report (`RPT_SHAREBONUS_DET`)
2. If empty → fund/ETF dividend report (`RPT_F10_FUND_DIVIDEND`)

Non-distribution plans (e.g. `不分配`) are filtered out. If `limit` exceeds one upstream page (500 rows), additional pages are fetched until `limit` is reached or pages are exhausted.

**Returns** `Promise<StockDividendRecord[]>`

```ts
type StockDividendRecord = {
  code: string;
  reportDate: string;                 // announcement date YYYY-MM-DD
  dividendPlan: string;               // vendor text, e.g. "10派1.689元(含税,扣税后1.5201元)"
  exDividendDate: string | null;      // 除权除息日
  cashDividendPerShare: number | null; // 含税，元/股 or 元/份
};
```

**Cash math (broker pre-tax)**

```text
到账含税现金 ≈ 持仓数量 × cashDividendPerShare
```

- Stocks: `cashDividendPerShare = PRETAX_BONUS_RMB / 10`（每 10 股派息 → 每股）
- ETFs: `cashDividendPerShare = DIVIDEND`（每份）
- Personal dividend tax is **not** applied here (depends on holding period; often settled when selling)

```ts
import { getDividendRecords } from 'cn-market-data';

const icbc = await getDividendRecords('sh601398');
// e.g. cashDividendPerShare === 0.1689  →  1000 shares × 0.1689 = 168.9 yuan (pre-tax)

const etf = await getDividendRecords('sh515080');
// e.g. cashDividendPerShare === 0.02    →  10000 units × 0.02 = 200 yuan (pre-tax)

const recent = await getDividendRecords('sh601398', { limit: 10 });
```

---

## API overview

| Function | Data | Source | Upstream requests |
|---|---|---|---|
| `getKlineBars` | OHLCV | Sina / Tencent | 1; up to 2 with fallback |
| `getOrderBook` | 五档盘口 | Tencent / Baidu | 1; up to 2 with fallback |
| `getTradeTicks` | 分笔成交 | Baidu / Tencent | 1; up to 2 with fallback |
| `getMinuteCapitalFlow` | 分钟资金流 | East Money | 1 |
| `getDailyCapitalFlow` | 日资金流 | East Money | 1 |
| `getMarginFinancingRecords` | 融资融券 | East Money | 1 |
| `getDividendRecords` | 现金分红（股/ETF） | East Money | 1–2 (+1 per extra 500-row page) |

---

## Public surface

Only the Facade is published:

| Category | Exports |
|---|---|
| Methods | `getKlineBars`, `getOrderBook`, `getTradeTicks`, `getMinuteCapitalFlow`, `getDailyCapitalFlow`, `getMarginFinancingRecords`, `getDividendRecords`, `assertMarketCode` |
| Options | `RequestOptions`, `LimitOptions`, `GetKlineBarsOptions`, `GetDailyCapitalFlowOptions` |
| Types | `Fetcher`, `Frequency`, `KlineBar`, `OrderBookLevel`, `StockOrderBook`, `StockTradeTick`, `CapitalFlowPoint`, `DailyCapitalFlowPoint`, `StockMarginFinancingRecord`, `StockDividendRecord` |

Vendor `build*` / `parse*` helpers are **not** part of the public API (repo-internal only).

---

## Custom `fetcher` & timeouts

Use a custom `fetcher` for Cloudflare Workers, proxies, request queues, or tests. The Facade passes `{ signal }` as the second argument so the default timeout can abort the request — forward `init` to keep that behavior.

```ts
import { getKlineBars } from 'cn-market-data';

await getKlineBars('sh600519', {
  frequency: '1d',
  count: 30,
  timeoutMs: 10_000,
  fetcher: (input, init) => fetch(input, init),
});
```

- **Timeout** — each upstream request is aborted after `timeoutMs` (default `15000` ms) and throws `request timed out after <ms>ms: <url>`.
- **Workers** — pass a thin wrapper around your runtime `fetch`; no Node-specific APIs are used (`TextDecoder`, `Intl.DateTimeFormat`, `AbortController` are all standard).
- **Vendor encoding** — Tencent and Baidu text payloads are decoded as GBK inside the adapters.

---

## Notes / limits

- No built-in rate limiting, retry, or cache; throttling and backoff are the caller's responsibility (see [Rate limits & responsible use](#rate-limits--responsible-use)).
- Day/week/month history depth is bounded by upstream APIs (~1000 bars).
- Intraday capital flow and tick endpoints only serve data for the current/recent trading session; outside trading hours some vendors may return empty arrays.
- Dividend precision for stocks follows East Money `PRETAX_BONUS_RMB` (e.g. ICBC `1.689` / 10 = `0.1689`).
- Dividend record lookup always queries the stock report first; ETFs therefore incur two upstream requests.
- Hong Kong / overseas symbols are rejected by design.
- Not financial advice; data is for engineering / research use.

---

## Development & testing

All Facade tests hit **real upstreams** (no mocked network), so the suite requires network access to Sina, Tencent, Baidu and East Money. Capital-flow tests are spaced apart with a 3 s gap because East Money `push2` / `push2his` throttle burst requests by dropping the connection; if the suite runs while that IP-level throttle is active, wait for the cool-down and re-run.

```bash
npm install
npm run build   # compile src/ → dist/
npm test        # live Facade suite (test/facade.live.test.ts)
```

Coverage: `assertMarketCode`, `getKlineBars` (1d / 1w / 15m, stock + ETF), `getOrderBook`, `getTradeTicks`, `getMinuteCapitalFlow`, `getDailyCapitalFlow`, `getMarginFinancingRecords`, `getDividendRecords` (stock + ETF).

See [ARCHITECTURE.md](./ARCHITECTURE.md) for layer boundaries and [PUBLISHING.md](./PUBLISHING.md) for the release checklist.

---

## Sponsor

<p>
  <a href="https://chartsreplay.app/" title="ChartsReplay">
    <img src="./assets/chartsreplay-icon.svg" alt="ChartsReplay" width="72" height="72" />
  </a>
  <br />
  <a href="https://chartsreplay.app/"><strong>ChartsReplay</strong></a> — 网页端期货回测与 1 分钟模拟交易平台，基于 TradingView 图表，覆盖 ES、NQ、GC 期货与 BTC / ETH 现货。
</p>

Thanks to our sponsor for supporting the maintenance of this project.

---

## License

[MIT](./LICENSE) © rookie-ricardo
