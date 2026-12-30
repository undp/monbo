Groups 1 and 2 write disjoint source files. Group 3 writes test files only. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`.

## 1. Exports and details data

Files: apps/web/src/utils/download.ts, apps/web/src/utils/resultsExport.ts, apps/web/src/utils/farmFieldRows.ts

- [x] 1.1 `download.ts` (design D3): write the production properties through `reportFieldPlan`, leaving a null or out-of-report value out. Write the crop guard exactly as `...(plan.cropType.inReport && farm.cropType ? { cropType: farm.cropType } : {}),`.
- [x] 1.2 `resultsExport.ts` (design D3): `farmToTemplateRow` writes `""` for a null period, quantity, unit or crop, and `exportColumns(null, ...)` marks from `new Set(EXCEL_MANDATORY_HEADERS)`. Write the quantity cell exactly as `productionQuantity: farm.production ?? "",`.
- [x] 1.3 `farmFieldRows.ts` (design D2): skip core fields except `documents`, skip the four production ids, and read documents by id. Write the skip exactly as `if ((field.kind === "core" && field.id !== "documents") || PRODUCTION_FIELD_IDS.has(field.id) || !field.enabled) return [];`.

## 2. Tables and details

Files: apps/web/src/components/page/uploadData/FarmRowsTable.tsx, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx, apps/web/src/components/page/territorialAnalysis/FarmDetails.tsx

- [x] 2.1 `FarmRowsTable.tsx` (design D1): compute `showCrop` / `showProduction` over the block's rows and render the header and row cells only when true. Write `showCrop` exactly as `const showCrop = rows.some(({ row }) => !!row.cropType?.trim());` (each element of `rows` is `{ source, row, index }`, `FarmRowsTable.tsx:107-109`).
- [x] 2.2 `ValidationResultsTable.tsx` (design D1):
  - compute visibility over `views` (every validated farm, `ValidationResultsTable.tsx:242-248`), and leave the `cropType` / `production` columns out when false;
  - `productionText` returns `""` for a null production, and the cell shows "—";
  - sort nulls last;
  - the card renders only the attributes present in `columns`, and none that is empty.
  - Write the visibility exactly as `const showProduction = views.some(({ farm }) => farm.production !== null);`.
- [x] 2.3 `FarmDetails.tsx`: add the crop row only when `farm.cropType?.trim()`.

## 3. Tests

Files: apps/web/src/utils/geojson.test.ts, apps/web/src/utils/resultsExport.test.ts, apps/web/src/utils/farmFieldRows.test.ts, apps/web/src/components/page/uploadData/FarmRowsTable.test.tsx, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx, apps/web/src/components/page/territorialAnalysis/FarmDetails.test.tsx

- [x] 3.1 `geojson.test.ts`:
  - spec scenarios "A farm without production data" (no properties) and "Production data outside the report" (**fix tripwires**, red before). Mutant: `--file src/utils/download.ts --find '...(plan.cropType.inReport && farm.cropType ? { cropType: farm.cropType } : {}),' --replace 'cropType: farm.cropType,'`;
  - the default-fields feature stays equal to today's (**regression guard**, the existing tests unchanged).
- [x] 3.2 `resultsExport.test.ts`:
  - a farm with null period, production, unit and crop gives empty cells (**fix tripwire**). Mutant: `--file src/utils/resultsExport.ts --find 'productionQuantity: farm.production ?? "",' --replace 'productionQuantity: farm.production as number,'` (red because the cell becomes `null`);
  - the existing test that the default fields and `null` give the same columns and rows (`resultsExport.test.ts:354-366`) stays unchanged and green (**regression guard**). Mutant: `--file src/utils/resultsExport.ts --find 'new Set(EXCEL_MANDATORY_HEADERS)' --replace 'new Set<string>()'`.
- [x] 3.3 `farmFieldRows.test.ts`: documents (core) get their row, the production builtins get none, region and association are unchanged (**fix tripwire**, red before). Mutant: `--file src/utils/farmFieldRows.ts --find '(field.kind === "core" && field.id !== "documents")' --replace '(field.kind === "core")'`.
- [x] 3.4 `FarmRowsTable.test.tsx`: scenario "A list without production data" (no Cultivo / Producción headers), and a mixed list shows "—" (**fix tripwire**). Mutant: `--file src/components/page/uploadData/FarmRowsTable.tsx --find '!!row.cropType?.trim()' --replace 'true'`.
- [x] 3.5 `ValidationResultsTable.test.tsx`: scenarios "No farm with production data", "Some farms without production data" and, with `stubViewportWidth` (`src/test/viewport.ts`), "A farm without production data" on the card (**fix tripwires**; the card one fails before with a crash or "null"). Mutant: `--file src/components/page/polygonsValidation/ValidationResultsTable.tsx --find 'const showProduction = views.some(({ farm }) => farm.production !== null);' --replace 'const showProduction = true;'`.
- [x] 3.6 `FarmDetails.test.tsx`: scenarios "A farm without a crop type" and "Documents with a country's stored flags" (documents as core) (**fix tripwires**). The default-configuration test stays unchanged. Done when `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` pass in `apps/web`, and `uv run pytest` in `apps/api` still passes (this is the batch's last change, so the whole tree must be green).
