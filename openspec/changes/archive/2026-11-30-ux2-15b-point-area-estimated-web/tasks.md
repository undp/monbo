Groups 1 and 2 are disjoint in files. Mutant commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`. Each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use the
equivalent single-site edit and record it in your report.

Tests are written first. A **fix tripwire** must be observed red against the pre-change tree, meaning
after `ux2-15` and before this change's cell. A **regression guard** is green before the change and
goes red under its mutant after it.

## 1. Fixtures follow the contract

Files: apps/web/src/test/factories.ts, apps/web/src/utils/resultsExport.test.ts, apps/web/src/utils/validationResults.test.ts, apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx

- [x] 1.1 Add `areaEstimated: false` to `makeFarm`'s default point (`test/factories.ts`) and to the
      point literals typed as `FarmData` in the three test files. Done when
      `pnpm exec tsc --noEmit` reports no error in these files, and their tests pass unchanged.

## 2. The estimated mark

Files: apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx, apps/web/src/locales/es/polygonValidation.json, apps/web/src/locales/en/polygonValidation.json

- [x] 2.1 Fix tripwire (red pre-change), in `ValidationResultsTable.test.tsx`. Give CO-008's point
      `areaEstimated: true`, keeping its area of 35.93 m², the only other point literal of the file.
      In "shows the area after the validation, and its origin" (`:241-255`), CO-008 now reads
      "36 m² (estimado)".

      Add a case "explains an estimated area":
      1. `fireEvent.mouseOver` CO-008's "36 m² (estimado)".
      2. `await screen.findByRole("tooltip")`.
      3. The tooltip reads "El archivo no trae la superficie de este punto: se usa 36 m² por defecto."
      4. The mark's element has `tabIndex` 0.

      No tab count changes: CO-008 stays `VALID`. Mutant:
      `--file apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx --find 'farm.polygon.areaEstimated !== true' --replace 'farm.polygon.areaEstimated !== false' --test apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx`.
- [x] 2.2 Regression guard: in the same case, CO-001, a point from `makeFarm` with
      `areaEstimated: false`, still reads exactly "1 ha": `getByText("1 ha")` finds a text node
      without "(estimado)". Mutant:
      `--file apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx --find 'if (farm.polygon.type !== "point" || farm.polygon.areaEstimated !== true) return area;' --replace 'if (farm.polygon.type !== "point") return area;' --test apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx`.
- [x] 2.3 Add `results.estimatedArea` and `results.estimatedAreaRule` to both locales, and implement
      design.md Decision 1.

## 3. Checks

Files: (none expected)

- [ ] 3.1 From `apps/web`, these pass, the schema check of CI included (`src/api/schema.d.ts` matches
      `apps/api/openapi.json`):
      - `pnpm exec tsc --noEmit`
      - `pnpm run lint`
      - `pnpm test`

      Then `openspec validate ux2-15b-point-area-estimated-web --strict` passes.

## 4. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 4.1 After this change's commit, the orchestrator validates `regression_farms.xlsx` with
      `pnpm dev`:
      - F05 (a point without area) reads "1 ha (estimado)" with its tooltip;
      - F04 (a point with its area) reads its area without the mark.

      It records the result in the PR.
