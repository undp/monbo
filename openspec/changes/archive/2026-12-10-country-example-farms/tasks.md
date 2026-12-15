Groups 1 and 2 write disjoint files.

## 1. Places per country

Files: apps/web/src/utils/uploadExampleFarms.ts, apps/web/src/utils/countryFiles.ts

- [x] 1.1 In `uploadExampleFarms.ts`, add `EXAMPLE_PLACES` for `CO` and `EC` (design decision 1) and `option1Farms(country)` / `geojsonFarms(country)` (decision 2), with a 4-decimal rounding helper. Keep the CR literals, `OPTION_1_FARMS`, `GEOJSON_FARMS` and `OPTION_3_FARMS` unchanged.
- [x] 1.2 In `countryFiles.ts`, use `geojsonFarms(country)` for `exampleGeojson` and `option1Farms(country)` for `example`; `exampleGeo` keeps `OPTION_3_FARMS`.

## 2. Tests

Files: apps/web/src/utils/countryFiles.test.ts

- [x] 2.1 CO card 1 example: five farms with region «Caldas»; the first polygon's first vertex is `[-75.61, 4.985]` and the point is near -75.59, 4.984; WKT cells start with `POLYGON ((-75.`. **Fix tripwire** (red pre-change: Heredia). Mutant: `--find 'option1Farms(country)' --replace 'option1Farms(null)'` (adjust to the exact literal) → red.
- [x] 2.2 EC GeoJSON example: five features with region «Zamora Chinchipe» and the first vertex `[-78.96, -4.07]`; no coordinate has more than 4 decimals. **Fix tripwire.** Mutant: `--find 'geojsonFarms(country)' --replace 'geojsonFarms(null)'` → red.
- [x] 2.3 Unknown country (`PE`) and CR: card 1 and card 2 are today's (Heredia / Alajuela, CR coordinates). **Regression guard.** Mutant: change the fallback to `EXAMPLE_PLACES.CO` → red.
- [x] 2.4 Card 3's Excel example for CO keeps «Heredia». **Regression guard.** Mutant: make `exampleGeo` use `option1Farms(country)`'s regions → red.

## 3. Close

- [x] 3.1 From `apps/web`: `pnpm exec vitest run src/utils src/locales`, `pnpm exec tsc --noEmit`, `pnpm run lint`.
- [ ] 3.2 Manual, not automatable here (validation's country check runs in the API against boundary data): after merge, on `dev`, download card 1's and card 2's examples for CO and EC, upload and validate them, and check no farm is «Fuera del país declarado». Recorded in the PR's manual steps.
