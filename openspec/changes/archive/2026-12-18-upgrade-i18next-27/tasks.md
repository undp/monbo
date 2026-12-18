## 1. Dependencies

Files: apps/web/package.json, apps/web/pnpm-lock.yaml

- [x] 1.1 Upgrade `i18next` to `^27.2.15` and `react-i18next` to `^18.0.3` together (`pnpm add i18next@^27.2.15 react-i18next@^18.0.3`). Done when the lockfile resolves both, keeps every `libc:` line it had, and `pnpm install --frozen-lockfile` succeeds

## 2. Type fixes

Files: apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx, apps/web/src/components/page/territorialAnalysis/ResultCommentModal.tsx, apps/web/src/utils/report/sections.tsx

- [x] 2.1 In each of the three helpers, `options?: Record<string, unknown>` becomes `options: Record<string, unknown> = {}`. Done when `pnpm exec tsc --noEmit` reports no error. Guard: `tsc` itself (`falsify.mjs` doesn't apply, it runs a test file); reverting any one of the three makes `tsc` fail with TS2345

## 3. Tests

Files: apps/web/src/utils/i18n.test.ts

Groups 1, 2, 3 and 4 are mutually disjoint. Mutant paths are relative to `apps/web`.

- [x] 3.1 New `src/utils/i18n.test.ts`, test (regression guard): `initTranslations("fr", ["common"], createInstance(), resources)` with in-memory `es` and `en` resources translates a key in Spanish. Done when it passes. Mutant: `--file src/utils/i18n.ts --find "fallbackLng: i18nConfig.defaultLocale," --replace "" --test src/utils/i18n.test.ts` turns it red
- [x] 3.2 Same file, test (fix tripwire): `t("key", { date: "17/12/2025" })` on a string `"Fecha: {{date}}"` returns `"Fecha: 17/12/2025"`, with the default escaping. Done when it fails on i18next 26 (before task 1.1, or with `i18next` set back to 26.7.2 and reinstalled) and passes on 27. `falsify.mjs` doesn't apply: the guarded behaviour belongs to the installed package
- [ ] 3.3 The whole web suite, `pnpm run lint` and `pnpm run build` pass

## 4. Changelog

Files: CHANGELOG.md

- [x] 4.1 Under `[Unreleased]` → `### Changed`, add: "Update i18next to 27 and react-i18next to 18. A date or any value with a `/` interpolated in a text now shows as written". Done when the entry is there
