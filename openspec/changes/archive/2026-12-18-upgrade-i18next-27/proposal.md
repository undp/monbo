## Why

Dependabot's #115 (i18next 26.7.2 → 27) fails CI and can't be merged as is: i18next 27 needs react-i18next 18, which the PR doesn't include, and i18next 27's stricter types reject three of our `t()` wrappers. With both upgrades and a one-line fix per wrapper, the suite, the type-check and the build pass.

## What Changes

- Upgrade `i18next` from `^26.7.2` to `^27.2.15` and `react-i18next` from `^17.1.13` to `^18.0.3`, together, as the toolchain spec requires for coupled upgrades.
- Three helpers that wrap `t()` with optional values pass `{}` instead of `undefined` (a default parameter): `DownloadFormatModal.tsx`, `ResultCommentModal.tsx` and `utils/report/sections.tsx`.
- A new `src/utils/i18n.test.ts` checks two i18next 27 behaviours Monbo relies on: an unsupported language falls back to Spanish, and an interpolated `/` (a date) is no longer escaped.
- The toolchain spec names i18next 27 with react-i18next 18.
- A `CHANGELOG.md` entry.

## Non-goals

- jsdom 31 (change `upgrade-jsdom-31`, same PR).
- Adopting new i18next 27 features (selector keys, `strictInterpolationChecks` beyond what the type-check needs).
- Refreshing the stale version table in `apps/web/README.md`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `frontend-dependency-toolchain`: "Current frontend dependency set with satisfied peers" pairs i18next 27 with react-i18next 18 instead of 26 with 17.

## Impact

- `apps/web/package.json`, `apps/web/pnpm-lock.yaml`, three source files (a default parameter each), one new test file and `CHANGELOG.md`.
- What users see: a value interpolated with i18next's default escaping keeps its `/` (a date reads `17/12/2025`, not `17&#x2F;12&#x2F;2025`). No API contract or environment variable changes. Merging deploys dev.
