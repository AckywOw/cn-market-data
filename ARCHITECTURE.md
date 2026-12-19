# Architecture

## Layers

```text
Consumer
  → Facade (src/index.ts)          ← only public npm surface
    → vendors/*                    ← private adapters (not exported)
      → Sina / Tencent / Baidu / East Money HTTP
```

| Layer | Path | Public? | Responsibility |
|---|---|---|---|
| Facade | `src/index.ts` | **yes** (`cn-market-data`) | Market-code validation, vendor orchestration, normalized DTOs |
| Types / common | `src/types.ts`, `src/common.ts` | types + `assertMarketCode` / `Fetcher` via Facade | Shared contracts and helpers |
| Vendors | `src/vendors/{sina,tencent,baidu,eastmoney}/` | **no** | Single-source URL build, parse, fetch |

## Facade rules

1. Consumers only call `get*` methods (plus `assertMarketCode` when needed).
2. Root package exports **must not** include `build*Url` or `parse*` helpers.
3. Every Facade `get*` starts with `assertMarketCode(code)`.
4. Options types are explicit and exported: `RequestOptions`, `LimitOptions`, `GetKlineBarsOptions`, `GetDailyCapitalFlowOptions`.
5. Vendor fallback stays inside the Facade (or a private orchestrator), never in the consumer.

## Vendor rules

1. One vendor module owns one upstream protocol.
2. Prefer `fetch*` naming for adapter entry functions that the Facade calls (`fetchDividendRecords`, …). Vendor-prefixed names like `getSinaKlineBars` are fine when the prefix already marks them as internal.
3. Adapters trust the code string already normalized by the Facade; they do not re-validate market scope unless needed for URL shaping.
4. Repo tests may import `src/vendors/**` directly if needed. npm consumers cannot.
5. Facade tests use **real upstream HTTP only** (no mocked `fetcher`). `npm test` is the live suite.

## Adding a capability

1. Add/extend DTO in `src/types.ts` if needed.
2. Implement adapter under `src/vendors/<source>/`.
3. Expose a new `get*` on the Facade only.
4. Document in README (API + error semantics).
5. Add/adjust tests in the live suite (`test/facade.live.test.ts`). The repo is live-only since v1.3.0; there are no mocked network / fixture suites.
6. Bump version per `PUBLISHING.md` / SemVer.

## Market scope

A-share + China-listed ETF (`sh######` / `sz######`) only. Hong Kong / overseas are out of scope unless a future major expands `assertMarketCode` and adapters together.
