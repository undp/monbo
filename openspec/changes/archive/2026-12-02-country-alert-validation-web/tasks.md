Groups write disjoint files except group 4 (fixtures, any test file that builds a validation response). Informative only: run them in order.

## 1. Sending the country and the alert helpers

Files: apps/web/src/api/polygonValidation.ts, apps/web/src/api/usageHeaders.test.ts, apps/web/src/interfaces/PolygonValidation.ts, apps/web/src/utils/countryAlerts.ts, apps/web/src/utils/countryAlerts.test.ts, apps/web/src/locales/es/polygonValidation.json, apps/web/src/locales/en/polygonValidation.json

- [x] 1.1 `validatePolygons` sends `country: farm.country` per item (design §1). In `src/api/usageHeaders.test.ts`, assert the posted body's item has `country` (the test already stubs the request for `validatePolygons`; keep its approach). Mutant: `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file apps/web/src/api/polygonValidation.ts --find "country: farm.country" --replace "country: undefined" --test apps/web/src/api/usageHeaders.test.ts` must go red (the literal design §1 pins).
- [x] 1.2 `interfaces/PolygonValidation.ts`: export `CountryAlert`; update the comment listing the response's parts.
- [x] 1.3 New `utils/countryAlerts.ts` with `countryAlertOf`, `countryAlertText`, `countryAlertNote` (design §2), and the four keys under `countryAlert` in both `polygonValidation.json` locales with the texts of the design's table.
- [x] 1.4 New `utils/countryAlerts.test.ts` (real i18n via the shared test setup, as `geometryErrors.test.ts` does): the three texts in es and en, `countries` order (declared first), `countryAlertOf` with and without a match. Mutant: `… --file apps/web/src/utils/countryAlerts.ts --find "[alert.declaredCountry, ...alert.otherCountries]" --replace "[...alert.otherCountries]" --test apps/web/src/utils/countryAlerts.test.ts` must go red.

## 2. The view and the row

Files: apps/web/src/utils/validationResults.ts, apps/web/src/utils/validationResults.test.ts, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx

- [x] 2.1 `FarmValidationView.countryAlert`, set in `farmValidationViews`; `withoutFarm` drops the removed farm's alerts (design §3).
- [x] 2.2 `validationResults.test.ts`: a `VALID` farm with an alert keeps `kind` `ready`, tab `valid` and counts in the `ready` card only; a farm with an overlap and an alert keeps `kind` `overlap`; `withoutFarm` drops the alert of the removed farm and keeps the others'; `reconcileManualValidations` and `withFarmStatus` keep `countryAlerts`. Mutant: `… --file apps/web/src/utils/validationResults.ts --find "(alert) => alert.farmId !== farmId" --replace "() => true" --test apps/web/src/utils/validationResults.test.ts` must go red.
- [x] 2.3 `StatusCell` shows the alert line with its tooltip (design §3; `fontSize: 12`).
- [x] 2.4 `ValidationResultsTable.test.tsx`: F09-like `VALID` farm with an `outside_declared_country` alert shows "Listo" and "Fuera del país declarado (PE)" in the valid tab; a `crosses_border` alert shows "Cruza la frontera (CO, EC)"; an overlapped farm with an alert shows its overlap text, its "Validar manualmente" action and the alert; a farm without alert shows no alert line. Mutant: `… --file apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx --find "view.countryAlert &&" --replace "false &&" --test apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx` must go red (the literal `{view.countryAlert && (` that design §3 pins).

## 3. Documentation

Files: apps/web/src/content/documentation/es/validation.md, apps/web/src/content/documentation/en/validation.md

- [x] 3.1 Add the bullet of design §4 inside the details block "Más detalle: estados y nuevas cargas" (es) and its English counterpart (en). Done when: `pnpm exec vitest run src/utils/documentation.test.ts` is green and the Spanish closed-details count is unchanged.

## 4. Fixtures and the whole suite

Files: apps/web/src/test/factories.ts, apps/web/src/**/*.test.ts, apps/web/src/**/*.test.tsx

- [x] 4.1 Add `countryAlerts: []` to `makeValidationResults` and to every `ValidateFarmsResponse` literal that `tsc` flags (tests and any non-test construction found with `grep -rn "inconsistencies:" src`, other than `schema.d.ts`).
- [x] 4.2 From `apps/web`: `pnpm install --frozen-lockfile` if `node_modules` is missing, then `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` green.
