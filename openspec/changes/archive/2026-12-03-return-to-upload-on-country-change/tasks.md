Groups 1 and 2 write disjoint files. Paths are relative to the repo root; `H` is
`apps/web/src/hooks/useCountryChange.ts` and `T` is `apps/web/src/hooks/useCountryChange.test.tsx`.
Every falsify command runs from the repo root:
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file H --find '<find>' --replace '<replace>' --test T --expect red`.

## 1. Tests first (fix tripwires red on the pre-change tree)

Files: apps/web/src/hooks/useCountryChange.test.tsx

- [x] 1.1 In `T`, wrap the hook in a `SnackbarContext.Provider` whose `openSnackbar` is a `vi.fn()` (reset per test), through `renderHookWithData`'s `wrapper` option, as `TerritorialAnalysisLayersPageContent.test.tsx` does. Add a `withValidation` context helper (`polygonsValidationResults` from `makeValidationResults` in `src/test/factories.ts`, with one `F01` result, `selectedCountry: "CR"`, no analysis).
- [x] 1.2 **Fix tripwire A** — "goes to the upload page from the validation results page": `setPathname("/polygons-validation")`, `withValidation`, `requestCountryChange("PE")` → `router.push` called once with `"/polygons-validation/upload-data"`; `setPolygonsValidationResults` called with `null`; `setFarmsData` updater keeps the farms with country `PE`. Must be **red** before group 2. Mutant (post-change, expect red): find `withoutLocale(pathname) === VALIDATION_RESULTS_PAGE` → replace `false`.
- [x] 1.3 **Fix tripwire B** — "keeps the language on the way back": `locale: "en"`, `setPathname("/en/polygons-validation")`, `withValidation` → `router.push("/en/polygons-validation/upload-data")`. Red before group 2. Mutant: find `localizedPath(VALIDATION_UPLOAD_PAGE, i18n.language)` → replace `VALIDATION_UPLOAD_PAGE`.
- [x] 1.4 **Fix tripwire C** — "tells the user the validation was cleared, and stays on a stage 2 page": `setPathname("/territorial-analysis/layers")`, `withValidation`, `requestCountryChange("PE")` → `openSnackbar` called once with `{ type: "info", message: "Cambiaste el país a Perú. Valida tus polígonos de nuevo: la validación anterior revisaba otro país." }` and `router.push` not called. Red before group 2 (no notice today). Mutants: (a) find `if (hadValidation) openSnackbar(` → replace `if (false) openSnackbar(`; (b) the "stays" half is a regression guard: find `withoutLocale(pathname) === VALIDATION_RESULTS_PAGE` → replace `true`.
- [x] 1.5 **Regression guard D** — "no notice and no navigation without a validation": `setPathname("/polygons-validation")`, `beforeAnalysis()` (validation null), `requestCountryChange("PE")` → `openSnackbar` and `router.push` not called. Green pre-change. Mutants: (a) find `if (hadValidation) openSnackbar(` → replace `if (true) openSnackbar(`; (b) find `const onValidationResults = hadValidation &&` → replace `const onValidationResults =`.
- [x] 1.6 **Regression guard E** — "an explicit destination wins": `setPathname("/polygons-validation")`, `withValidation`, `requestCountryChange("PE", { navigateTo: "/territorial-analysis" })` → `router.push` called once, with `"/territorial-analysis"`. Mutant: find `const target = navigateTo ?? (` → replace `const target = (`.
- [x] 1.7 **Regression guard F** — extend the existing after-analysis test "waits for the user to confirm a restart" with a validation loaded and `setPathname("/polygons-validation")`: `openSnackbar` and `router.push` not called. Mutant: find `if (territorialAnalysisResults) {` → replace `if (false) {` (expect red).
- [x] 1.8 Run `pnpm exec vitest run src/hooks/useCountryChange.test.tsx` from `apps/web` on the pre-change hook and record that A, B and C are red and D, E, F green.

## 2. Hook and copy

Files: apps/web/src/hooks/useCountryChange.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 In `H`, implement design.md Decision 1 with the exact identifiers it names (`VALIDATION_RESULTS_PAGE`, `VALIDATION_UPLOAD_PAGE`, `hadValidation`, `onValidationResults`, `target`) so the mutants of group 1 apply literally. Read `usePathname`, `SnackbarContext.openSnackbar` and `useTranslation()`'s `t`/`i18n`; add every new value to the `useCallback` deps. Update the JSDoc to say where the user lands and that a notice explains the cleared validation (lines ≤ 100 chars).
- [x] 2.2 Add `countrySelection.validationCleared` to `apps/web/src/locales/es/common.json` and `apps/web/src/locales/en/common.json` with the texts of design.md Decision 3.
- [x] 2.3 Run `pnpm exec vitest run src/hooks/useCountryChange.test.tsx src/locales/locales.test.ts src/components/reusable/CountryMenu.test.tsx` from `apps/web`: all green.
- [x] 2.4 Run every mutant listed in group 1 with `falsify.mjs` and confirm each turns its test red; `falsify.mjs --restore` afterwards.
- [ ] 2.5 From `apps/web`: `pnpm exec tsc --noEmit` and `pnpm run lint` pass.
