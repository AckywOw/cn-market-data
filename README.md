# cn-market-data

A-share / China ETF market data adapters for Node.js and Cloudflare Workers.

Unified code format: `sh600519`, `sz000001`, `sh510300`.

## Install

```bash
npm install cn-market-data
```

## Features

| API | Source |
|---|---|
| `getKlineBars` | Sina → Tencent fallback |
| `getOrderBook` | Tencent → Baidu fallback |
| `getTradeTicks` | Baidu → Tencent fallback |
| `getDailyCapitalFlow` / `getMinuteCapitalFlow` | East Money |
| `getMarginFinancingRecords` | East Money |
| `getDividendRecords` | East Money (stock report, then fund/ETF report) |

Dividend cash amount uses broker pre-tax semantics:

```ts
cash ≈ holdings × cashDividendPerShare
```

## Quick start

```ts
import {
  getKlineBars,
  getDividendRecords,
} from 'cn-market-data';

const bars = await getKlineBars('sh601398', { frequency: '1d', count: 120 });
const dividends = await getDividendRecords('sh515080');

console.log(bars.at(-1), dividends[0]?.cashDividendPerShare);
```

Pass a custom `fetcher` when running behind Cloudflare Workers or tests:

```ts
await getDividendRecords('sh601398', { fetcher });
```

## Notes

- Upstream vendors are unofficial public endpoints; expect rate limits and schema drift.
- Daily bar `count` is effectively capped by upstream sources (about 1000).
- Personal dividend tax depends on holding period and is **not** computed here.

## License

MIT
