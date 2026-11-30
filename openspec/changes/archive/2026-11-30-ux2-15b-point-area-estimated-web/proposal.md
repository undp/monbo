## Why

The UX audit of 2026-11-29 (MB-29) asks to show a point uploaded without a surface as "1 ha (estimado)",
with a tooltip stating the rule, instead of a plain "1 ha" that reads as measured. `ux2-15` makes the
API say so (`PointSummary.areaEstimated`). This change shows it, and updates the web test fixtures
that the new required field breaks.

## What Changes

- In the stage 1 results table, the Área cell of a point whose `areaEstimated` is `true` reads "<area>
  (estimado)". It is underlined with dots, focusable, and has a tooltip: "El archivo no trae la
  superficie de este punto: se usa <area> por defecto." Every other farm's area reads as today.
- Sorting and filtering by area are unchanged: the number is the same.
- New texts in `polygonValidation.json`, es and en.
- The test factory's default point and the point literals in four test files gain
  `areaEstimated: false`, so the web compiles against the regenerated `schema.d.ts`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `validation-results`: a new requirement, so an estimated area says so in the results table.

## Non-goals

- The mark in exports (Excel, GeoJSON), in the stage 2 tables or in the PDF report.
- The API side and the contract (`ux2-15-point-area-estimated`).

## Impact

- Web only:
  - `polygonsValidation/ValidationResultsTable.tsx` and its test;
  - `locales/{es,en}/polygonValidation.json`;
  - `test/factories.ts`;
  - `utils/resultsExport.test.ts`, `utils/validationResults.test.ts` and
    `polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx` (fixtures only).
