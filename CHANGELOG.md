# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.4.0] - 2026-12-19

### Added

- `RequestOptions.timeoutMs` — per-request timeout (default `15000` ms) wired through `AbortSignal` to `fetcher`.
- `getDividendRecords(code, { limit? })` — paginated dividend history (`limit` default `500`, 500-row upstream pages).
- README: Rate limits & responsible use section, improved structure, and sponsor section (ChartsReplay).
- Live capital-flow tests now space requests 3 s apart (with a note) to avoid East Money `push2` / `push2his` burst throttling; README documents the limitation and that no drop-in fallback exists.

### Fixed

- `limit <= 0` now returns `[]` (and skips the request) instead of returning all rows via `slice(-0)`.
- Tencent order-book parser matches the requested code segment instead of any segment containing `~`.
- Fallback failures now include both primary and fallback error messages, with the primary error as `cause`; HTTP errors include status and URL; non-JSON bodies report the URL.
- Sina / Tencent upstream URLs switched from `http://` to `https://`.
- Hoisted the Shanghai time `Intl.DateTimeFormat` formatter out of per-tick parsing.

## [1.3.0] - 2026-07-25

### Changed

- **Tests are live-only:** `npm test` hits real upstreams for every Facade API. Removed mocked network / parser unit suites.
- Expanded live coverage: kline `1d`/`1w`/`15m`, order book, ticks, minute/daily capital flow (+ date filter), margin financing, stock + ETF dividends.

## [1.2.0] - 2026-07-25

### Added

- Facade contract tests covering all public `get*` APIs (invalid codes, fallbacks, limits, ETF dividend path).
- Live smoke suite (`npm run test:live`) against real upstreams for ICBC + ETFs.

## [1.1.1] - 2026-07-25

### Fixed

- Clean publish artifact: remove stale pre-`vendors/` paths from `dist/` so the npm tarball only contains the Facade + `dist/vendors/*` adapters.

## [1.1.0] - 2026-07-25

### Changed

- **Strict Facade:** root package exports only `get*` methods, `assertMarketCode`, and public types/options. Vendor `build*` / `parse*` are no longer exported from `cn-market-data` (still available inside the repo under `src/vendors/` for tests).
- Adapters moved to `src/vendors/{sina,tencent,baidu,eastmoney}/`.
- Unified exported options: `RequestOptions`, `LimitOptions`, `GetKlineBarsOptions`, `GetDailyCapitalFlowOptions`.
- Added `ARCHITECTURE.md` describing Facade vs vendor boundaries.

## [1.0.0] - 2026-07-25

### Added

- `assertMarketCode()` — Facade entry points reject non A-share / China ETF codes (`hk*`, bare digits, etc.).
- Documented market scope, price-adjustment behavior, and error semantics in README.
- `PUBLISHING.md` for local version bump → git tag → npm publish.

### Changed

- **Breaking (vs 0.x):** invalid market codes now throw before any upstream request.
- Package scope clarified as **A-share + China-listed ETF only** (Hong Kong not supported).

## [0.1.1] - 2026-07-25

### Added

- Detailed Facade API documentation in README.

## [0.1.0] - 2026-07-25

### Added

- Initial public release: kline, order book, trade ticks, capital flow, margin financing, dividends.

[1.4.0]: https://github.com/rookie-ricardo/cn-market-data/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/rookie-ricardo/cn-market-data/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/rookie-ricardo/cn-market-data/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/rookie-ricardo/cn-market-data/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/rookie-ricardo/cn-market-data/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/rookie-ricardo/cn-market-data/compare/v0.1.1...v1.0.0
[0.1.1]: https://github.com/rookie-ricardo/cn-market-data/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/rookie-ricardo/cn-market-data/releases/tag/v0.1.0
