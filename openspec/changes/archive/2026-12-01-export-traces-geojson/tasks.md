All tests are Vitest, beside the code (`apps/web`, `pnpm exec vitest run <path>`). Every
tripwire names its minimal mutant for `falsify.mjs`. Groups 1 and 2 share
`apps/web/src/utils/geojson.test.ts`; group 3 is disjoint from both.

## 1. TRACES properties

Files: apps/web/src/utils/download.ts, apps/web/src/utils/geojson.test.ts

- [x] 1.1 In `getRowCommonDataAsObject`, add `ProductionPlace: farm.id,` right after `ProducerCountry`, with a comment that TRACES reads it as the production place's name and the ID matches the report.
- [x] 1.2 Remove the `coordinates` property and the now unused `getCoordinates` (check with grep that nothing else imports it).
- [x] 1.3 Test (fix tripwire): a polygon farm `F07` / "Luis Mora" / `CR` / 67,074.88 m² exports `ProducerName`, `ProducerCountry`, `ProductionPlace: "F07"` and `Area: 6.707488` with those exact keys. Mutant: `--find 'ProductionPlace: farm.id' --replace 'productionPlace: farm.id'`.
- [x] 1.4 Test (fix tripwire): the feature has no `coordinates` property; update the existing assertion at `geojson.test.ts:68` accordingly. Mutant: `--find 'association: farm.association || "",' --replace 'association: farm.association || "", coordinates: "",'`.
- [x] 1.5 Keep the existing `Area` tests (`geojson.test.ts:85-111`) and the round-trip test (`geoFile.test.ts:62-96`) green unchanged (regression guards).

## 2. Coordinates at 6 decimals without duplicate vertices

Files: apps/web/src/utils/geojson.ts, apps/web/src/utils/geojson.test.ts

- [x] 2.1 In `geojson.ts`, add `const TRACES_COORDINATE_DECIMALS = 6;`, a `roundCoordinate` (`Math.round(x * 10 ** TRACES_COORDINATE_DECIMALS) / 10 ** TRACES_COORDINATE_DECIMALS`), `const isSamePosition = (a: number[], b: number[]) => a[0] === b[0] && a[1] === b[1];`, and a `toTracesRing` that rounds every position, keeps a position only when `i === 0 || !isSamePosition(p, all[i - 1])` over the rounded ring, and appends the first position when the last differs from it.
- [x] 2.2 Add an exported `toTracesGeometry(geometry)` that applies `roundCoordinate` to a Point and `toTracesRing` to every ring of a Polygon or MultiPolygon, with a doc comment citing TRACES' 6-decimal truncation and its error 7.
- [x] 2.3 Apply `toTracesGeometry` to `feature.geometry` in `generateGeoJsonFarmsDataWithPolygonsValidation` and `generateGeoJsonFarmsDataWithLayerAnalysis`. Leave `generateGeoJsonFeature` and `getFarmGeoJsonGeometry` unchanged.
- [x] 2.4 Test (fix tripwire): for a point, a polygon with a hole and a MultiPolygon whose vertices have 10 decimals, both builders write no coordinate with more than 6 decimals (check every number's `String(n)` decimals) and each equals the original rounded to 6. Mutant: `--find 'TRACES_COORDINATE_DECIMALS = 6;' --replace 'TRACES_COORDINATE_DECIMALS = 7;'`.
- [x] 2.5 Test (fix tripwire): a ring with two consecutive vertices differing only after the 6th decimal exports with one of them, no two consecutive equal positions, at least 4 positions and last equal to first. Mutant: `--find 'i === 0 || !isSamePosition(p, all[i - 1])' --replace 'true'`.
- [x] 2.6 Test (fix tripwire): a ring whose vertex before the closing one differs from the first only after the 6th decimal exports closed and with no consecutive duplicates. Same mutant as 2.5.
- [x] 2.7 Test (regression guard): `generateGeoJsonFeature` (the layer images' body) keeps the 10 decimals. Mutant: `--find 'geometry: getFarmGeoJsonGeometry(farm),' --replace 'geometry: toTracesGeometry(getFarmGeoJsonGeometry(farm)),'`.

## 3. Compact file and the 25 MB warning

Files: apps/web/src/hooks/useGeoJsonDownload.tsx, apps/web/src/hooks/useGeoJsonDownload.test.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 3.1 In `useGeoJsonDownload`, serialise with `JSON.stringify(data)` (no indentation), and add `export const TRACES_MAX_FILE_BYTES = 25_000_000;` with a comment citing TRACES' 25 MB per DDS (error 16).
- [x] 3.2 After `saveAs`, when `blob.size > TRACES_MAX_FILE_BYTES`, call `openSnackbar({ type: "warning", message: t("common:snackbarAlerts:geoJsonOverTracesLimit", { size }) })` with the size in MB at one decimal, formatted for the user's language.
- [x] 3.3 Add `snackbarAlerts.geoJsonOverTracesLimit` to `locales/es/common.json` ("El GeoJSON pesa {{size}} MB. TRACES acepta hasta 25 MB por declaración de diligencia debida: reparte las fincas en varias declaraciones.") and `locales/en/common.json` ("The GeoJSON is {{size}} MB. TRACES accepts up to 25 MB per due diligence statement: split the farms across several statements.").
- [x] 3.4 New `useGeoJsonDownload.test.tsx`, following `hooks/useReportDownload.test.tsx` (mocks `file-saver`, wraps in `SnackbarContext.Provider`). Test (fix tripwire): a GeoJSON whose serialisation exceeds 25,000,000 bytes (one property of 26,000,000 characters) is saved and a `warning` snackbar is shown with its size. Mutant: `--find 'blob.size > TRACES_MAX_FILE_BYTES' --replace 'blob.size > TRACES_MAX_FILE_BYTES * 2'`.
- [x] 3.5 Test (regression guard): a small GeoJSON is saved with no snackbar. Mutant: `--find 'blob.size > TRACES_MAX_FILE_BYTES' --replace 'blob.size >= 0'`.
- [x] 3.6 Test (fix tripwire): the saved blob's size equals `JSON.stringify(data).length` for an ASCII GeoJSON (no indentation). Mutant: `--find 'JSON.stringify(data)' --replace 'JSON.stringify(data, null, 2)'`.

## 4. Verify

- [ ] 4.1 `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm exec vitest run src/utils src/hooks src/locales` from `apps/web` pass (the full gate runs in CI).
- [ ] 4.2 Manual (not automatable here: TRACES needs an operator account): in the PR, check the exported GeoJSON of the valid regression farms against the 16 errors of the TRACES GeoJSON File Description, as the acceptance criterion of #201 allows.
