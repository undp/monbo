## Context

Tried on top of `dev` (4f5c1d35) with i18next 27.2.15 and react-i18next 18.0.3: the 2,885 web tests pass, `pnpm run build` passes, and `tsc --noEmit` reports three errors with the same cause. Each helper is typed `(key: string, options?: Record<string, unknown>) => t(..., options)`, and i18next 27's `t()` overloads don't accept `undefined` options:

- `apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx:195`
- `apps/web/src/components/page/territorialAnalysis/ResultCommentModal.tsx:43`
- `apps/web/src/utils/report/sections.tsx:858`

react-i18next 18 declares `i18next >= 27.0.1` as its peer, and react-i18next 17 doesn't support i18next 27's types, so the two go together (`openspec/specs/frontend-dependency-toolchain/spec.md:64`).

i18next 27's runtime changes, checked against Monbo:

- `fallbackLng` no longer defaults to `dev`: Monbo sets it to the default locale (`apps/web/src/utils/i18n.ts:78`) and `supportedLngs` (`:79`).
- `returnEmptyString` defaults to `false`: no translation in `src/locales/*/*.json` is an empty string (checked with a script over every file).
- The default escape no longer escapes `/`. Values shown as text already use `AS_TEXT` (`apps/web/src/utils/asText.ts:6`); elsewhere a `/` now shows as written, which is the intent.
- Logger and post-processors per instance, refused unsafe language codes: Monbo registers neither and only uses `es` and `en`.

## Goals / Non-Goals

**Goals:** i18next 27 and react-i18next 18 with a clean type-check, tests and build.

**Non-Goals:** new i18next features; turning off `strictInterpolationChecks`.

## Decisions

- **Default parameter `options: Record<string, unknown> = {}`** in each helper. Alternatives rejected: `options ?? {}` at the call (same effect, noisier); `strictInterpolationChecks: false` in `CustomTypeOptions` (hides real missing-variable errors elsewhere); casting.
- **Test the two runtime behaviours** with `initTranslations` and in-memory `resources`, so the test doesn't load the real locales.

## Hazards

- `apps/web/package.json`, `apps/web/pnpm-lock.yaml`: local pnpm 10.26.1 drops the lockfile's `libc:` lines (seen in #296); restore them.
- `apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx`, `ResultCommentModal.tsx`, `apps/web/src/utils/report/sections.tsx`: no known hazard; the change is the parameter's default only.
- `apps/web/src/utils/i18n.test.ts` (new): `initTranslations` registers `initReactI18next` on the instance (`i18n.ts:64`); create a fresh instance per test.
- `CHANGELOG.md`: shared with `upgrade-jsdom-31`, which adds the `### Changed` section first.

## Signal tracing

N/A: the change introduces no signal.

## Data shape, API contract, cross-stack wiring

N/A: the web's dependencies and three local helpers only.

## Risks / Trade-offs

- [A `t()` call without the variables its string needs now fails the type-check] → that is `strictInterpolationChecks` doing its job; today's tree has none (the type-check passes after the three fixes).
