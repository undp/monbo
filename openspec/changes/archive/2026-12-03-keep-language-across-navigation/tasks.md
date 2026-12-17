Scope: 10 source files and 6 test files, all under `apps/web/src` (16 files; one over the
15-file guideline because `proxy.tsx` only gets a comment reworded). Groups 1 and 2 are
mutually disjoint; group 3 only adds test files. Run each test with
`pnpm exec vitest run <path>` from `apps/web`. Mutants run with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`.

## 1. Only the language menu changes the saved language
Files: apps/web/src/i18nConfig.ts, apps/web/src/proxy.tsx, apps/web/src/proxy.test.ts

- [x] 1.1 In `proxy.test.ts`, the test "keeps a saved language when a page in another language
  is opened" asserts the user's chosen behaviour: `proxy(request("/en/documentation", "es"))`
  answers a 307 to `/documentation` and sets no `NEXT_LOCALE` cookie
  (`response.cookies.get("NEXT_LOCALE")` is `undefined`). **Fix tripwire**: red on the
  pre-change config (today it answers 200 and sets `NEXT_LOCALE=en`).
- [x] 1.2 In `proxy.test.ts`, "saves the language of the first page opened":
  `proxy(request("/en"))` (no cookie) sets `NEXT_LOCALE` to `en`. **Regression guard**.
- [x] 1.3 In `proxy.test.ts`, replace "then lets the locale router drop the Spanish prefix and
  remember Spanish" with two cases: without a cookie, `/es/territorial-analysis` redirects to
  `/territorial-analysis` and saves `es`; with cookie `en`, it redirects to
  `/en/territorial-analysis` and sets no cookie. Keep "keeps the requested language prefix
  whatever the cookie says" (the 308 itself is unchanged).
- [x] 1.4 `i18nConfig.ts`: `serverSetCookie: "if-empty"` (typed so `i18nRouter` accepts it) with
  a one-line comment: only the language menu writes a saved language, and a saved language wins
  over a URL prefix, so a late prefetch of the previous language can't rewrite it.
  `proxy.tsx`: reword the comment above `OLD_STAGE_2` (no code change): the prefix is kept, and
  the locale router then applies the saved language as for any URL.
- [x] 1.5 Mutants (post-change tree), each → red:
  - `--file apps/web/src/i18nConfig.ts --find 'serverSetCookie: "if-empty"' --replace 'serverSetCookie: "always"' --test apps/web/src/proxy.test.ts`
  - `--file apps/web/src/i18nConfig.ts --find 'serverSetCookie: "if-empty"' --replace 'serverSetCookie: "never"' --test apps/web/src/proxy.test.ts`

## 2. Every in-app navigation keeps the page's language
Files: apps/web/src/hooks/useModuleRouter.tsx, apps/web/src/hooks/useStageEntry.ts, apps/web/src/hooks/useCountryChange.ts, apps/web/src/components/reusable/RequireCountry.tsx, apps/web/src/components/reusable/NavigateHomepageWhenEmptyData.tsx, apps/web/src/components/reusable/AnalysisOutdatedGuard.tsx, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx, apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx, apps/web/src/hooks/useModuleRouter.test.tsx, apps/web/src/hooks/useStageEntry.test.tsx, apps/web/src/hooks/useCountryChange.test.tsx

- [x] 2.1 Tests first (each **fix tripwire**, observed red before 2.2–2.4):
  - `useModuleRouter.test.tsx`: with `renderHookWithData(..., { locale: "en" })`, `"/"` pushes
    `"/en"`, `"/polygons-validation"` without farms pushes `"/en/polygons-validation/upload-data"`,
    and with farms pushes `"/en/polygons-validation"`.
  - `useStageEntry.test.tsx`: in English, "upload new data" (`modal.actions[0].handler()`) pushes
    `"/en/polygons-validation/upload-data"` after `resetAnalysis`.
  - `useCountryChange.test.tsx`: in English, `confirmRestart()` pushes `"/en"`.
  The existing Spanish assertions (bare paths) stay unchanged and must still pass.
- [x] 2.2 `useModuleRouter.tsx`: take `i18n` from `useTranslation()` and push
  `localizedPath(path, i18n.language)` for `"/"` and
  `localizedPath(!dataRef.current ? `${path}/upload-data` : path, i18n.language)` otherwise.
  Keep the `dataRef` pattern; add `i18n` to the `useCallback` deps.
- [x] 2.3 `useStageEntry.ts`: "upload new data" pushes
  `localizedPath(`${path}/upload-data`, i18n.language)` (keep `resetAnalysis()` first).
  `useCountryChange.ts`: `confirmRestart` pushes `localizedPath("/", i18n.language)`; add `i18n`
  to its deps. Leave `requestCountryChange`'s caller-built `navigateTo` as is.
- [x] 2.4 Localize the remaining literal navigations:
  - `RequireCountry.tsx` and `NavigateHomepageWhenEmptyData.tsx`: read the locale with
    `useParams()` (as `context/ReportContext.tsx:219-220`), falling back to
    `i18nConfig.defaultLocale` when the param is missing, and navigate to
    `localizedPath("/", locale)`.
  - `AnalysisOutdatedGuard.tsx`: `router.replace(localizedPath("/territorial-analysis/layers", locale))`.
  - `ValidationResultsTable.tsx:443`: `router.push(localizedPath("/polygons-validation/upload-data", i18n.language))`
    (the component already has `i18n` from `useTranslation()`).
  - `PolygonsValidationUploadDataPageContent.tsx:93`: `router.push(localizedPath("/polygons-validation", i18n.language))`;
    it already has `i18n` from `useTranslation()` (line 46); add it to the callback's deps if it has
    them. Do not change the stale-response guards around it (PR #232).
- [x] 2.5 Mutants (post-change tree), each → red:
  - `--file apps/web/src/hooks/useModuleRouter.tsx --find 'localizedPath(path, i18n.language)' --replace 'path' --test apps/web/src/hooks/useModuleRouter.test.tsx`
  - `--file apps/web/src/hooks/useStageEntry.ts --find 'localizedPath(`${path}/upload-data`, i18n.language)' --replace '`${path}/upload-data`' --test apps/web/src/hooks/useStageEntry.test.tsx`
  - `--file apps/web/src/hooks/useCountryChange.ts --find 'router.push(localizedPath("/", i18n.language))' --replace 'router.push("/")' --test apps/web/src/hooks/useCountryChange.test.tsx`
  If a find string is not single-site in the final code, adjust it to the smallest single-site
  edit that reverts the same call and note it in the commit report.

## 3. Guards for the redirects and against bare literal paths
Files: apps/web/src/components/reusable/HomeRedirects.test.tsx, apps/web/src/utils/localizedNavigation.test.ts

- [x] 3.1 `components/reusable/HomeRedirects.test.tsx` (new; render under `DataContext.Provider`
  with `makeDataContext`, and `setParams` from `@/test/navigation`):
  - `RequireCountry` with `countryHydrated: true`, no `selectedCountry` and `setParams({ locale: "en" })`
    calls `router.replace("/en")`; with `{ locale: "es" }` calls `router.replace("/")`; with no
    params calls `router.replace("/")`.
  - `NavigateHomepageWhenEmptyData` with `farmsData: null` and `setParams({ locale: "en" })`
    calls `router.push("/en")`.
  **Fix tripwires** for the English cases (red before 2.4).
- [x] 3.2 `utils/localizedNavigation.test.ts` (new; follow `config/typeScale.test.ts`): sweep
  every non-test `.ts`/`.tsx` under `src/` (excluding `test/`) and fail, listing `path:line`,
  for any `router.push(` or `router.replace(` whose first argument is a string or template
  literal starting with `/` (quotes `"`, `'` or backtick). A second case proves the matcher
  flags `router.push("/x")` and `` router.replace(`/${locale}/x`) `` in a synthetic source and
  does not flag `router.push(localizedPath("/x", l))` or `` router.push(`${pathname}?${q}`) ``.
  **Fix tripwire**: red on the pre-change tree (it lists the sites of group 2).
- [x] 3.3 Mutants (post-change tree), each → red:
  - `--file apps/web/src/components/reusable/RequireCountry.tsx --find 'router.replace(localizedPath("/", locale))' --replace 'router.replace("/")' --test apps/web/src/components/reusable/HomeRedirects.test.tsx`
  - `--file apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx --find 'localizedPath("/polygons-validation/upload-data", i18n.language)' --replace '"/polygons-validation/upload-data"' --test apps/web/src/utils/localizedNavigation.test.ts`

## 4. Verification

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` green.
- [x] 4.2 Manual (not automatable in jsdom: needs a production build's link prefetching): run
  `next build` and `next start` with `.env.development` loaded, then in a browser open `/`,
  switch to English, back to Spanish, and press "Empezar en Colombia": the upload page opens in
  Spanish, the `NEXT_LOCALE` cookie stays `es`, and the network panel shows no repeating
  `/documentation` prefetch. Also open `/en` with the cookie `es`: it redirects to `/`. Report the result in the commit report.
