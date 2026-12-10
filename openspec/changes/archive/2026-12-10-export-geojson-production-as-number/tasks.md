## 1. Export the quantity as a number

Files: apps/web/src/utils/download.ts, apps/web/src/utils/geojson.test.ts, apps/web/src/utils/geoFile.test.ts

- [x] 1.1 Write the tests first and observe them red against the current `download.ts` (**fix tripwires**):
  - `geojson.test.ts`, in "carries the EUDR properties" or a new `it`: a farm with `production: 12.345` gives `properties.production === 12.345` (a number).
  - `geoFile.test.ts`, near the existing round trips: `exported(makeFarm({ production: 12.345 }))` read back in `es` and in `en` gives `productionQuantity` 12.345 and no error or row problem.
- [x] 1.2 Change `download.ts:41` to `production: farm.production`. Both tests turn green.
  - Mutant (regression guard after the fix): `--find 'production: farm.production,' --replace 'production: farm.production.toString(),'` in `apps/web/src/utils/download.ts` → both tests red.
- [ ] 1.3 From `apps/web`: `pnpm exec vitest run src/utils/geojson.test.ts src/utils/geoFile.test.ts src/utils/resultsExport.test.ts` passes; `pnpm exec tsc --noEmit` and `pnpm run lint` pass.

## 2. Archive

Files: openspec/specs/results-export/spec.md, openspec/changes/export-geojson-production-as-number/**

- [x] 2.1 `openspec validate export-geojson-production-as-number --strict`; `openspec archive export-geojson-production-as-number --yes`; the main requirement has the `production` bullet and the new scenario, and its other scenarios are unchanged.
