## Why

The EUDR report has to say which Monbo version produced it (Reg. (EU) 2023/1115, art. 10(2)(g) and 12(5);
EUDR-7). The API knows its version (`GET /health` reports it since 2.0.1, `apps/api/app/main.py:64-75`), but the
web only loads `GET /config` (`apps/web/src/config/runtime.ts:7`, `apps/web/src/api/config.ts`), which carries
only the two thresholds (`apps/api/app/modules/config/router.py:10-23`).

## What Changes

- `GET /config` adds `monboVersion`: the deployed Monbo version, from the same source as
  `FastAPI(version=...)` and `GET /health` (`request.app.version`), so a release keeps bumping the same places.
- `openapi.json` and `schema.d.ts` regenerated. The web's `RuntimeConfig` (= `ConfigData`) gains the field;
  web tests build their config through a new `makeRuntimeConfig` factory instead of object literals.

Not breaking: a field is added to a response.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `product-configuration`: `GET /config` also publishes the Monbo version.

## Impact

- API: `app/modules/config/router.py`, `tests/modules/config/test_config.py`.
- Contracts: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts`.
- Web tests only: `src/test/factories.ts` (`makeRuntimeConfig`) and every test that builds a `RuntimeConfig`
  literal (about 28 files, found by `tsc`).

## Non-goals

- Reading or showing the version in the web or the report (EUDR-7).
- Changing where the version is declared or the release process.
