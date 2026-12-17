Mutants run from the repository root with
`node "$HOME/.inventures-pipeline/current/runtime/falsify.mjs" --file <path> --find <literal> --replace <literal> --test <test path>`.
A fix tripwire must be seen failing on the tree before the change it covers.

Groups 1 and 2 share `geoReservedNames.json`, so they run in order.

## 1. The reserved names

Files: apps/api/app/modules/admin/fields.py, apps/api/tests/modules/admin/test_fields.py, apps/web/src/test/fixtures/geoReservedNames.json

- [x] 1.1 In `test_fields.py`, `GEO_NAME_CASES` lists `("Justificación", "Justificación")` and `("justification", "Justification")` instead of the two comment names; the key cases list `("Comentarios", "comentario")` and `("Justificaciones", "justificac")` instead of `comentar_2`; a new test creates a field labelled "Comentario" / "Comment" and gets 201. Fix tripwire. Mutant: `--file apps/api/app/modules/admin/fields.py --find '("Justificación", "Justification")' --replace '("Comentario", "Comment")'`.
- [x] 1.2 Change `RESULT_COMMENT_HEADERS` and `resultCommentHeaders` in `geoReservedNames.json` (D2).

## 2. The texts

Files: apps/web/src/locales/*/common.json, apps/web/src/locales/*/polygonValidation.json, apps/web/src/locales/*/reportGeneration.json, apps/web/src/locales/*/territorialAnalysis.json, apps/web/src/locales/locales.test.ts, apps/web/src/components/page/**/*.test.tsx, apps/web/src/utils/*.test.ts, apps/web/src/utils/report.test.tsx

- [x] 2.1 In `locales.test.ts`, add the check of D3. Fix tripwire. Mutant: `--file apps/web/src/locales/es/territorialAnalysis.json --find "Eliminar justificación" --replace "Eliminar comentario"`.
- [x] 2.2 Write the copy of D1 in the eight locale files.
- [x] 2.3 Update the tests that assert the old texts: `LayerResultsTable`, `ResultCommentCell`, `ResultCommentModal`, `TerritorialAnalysisLayersPageContent`, `RemoveFarmButton`, `territorialAnalysis/DownloadPageData` and `DownloadFormatModal`. The modal's title is checked in both languages.
- [x] 2.4 Update `resultsExport.test.ts`, `geojson.test.ts` and `geoFile.test.ts`: the last Excel header and the GeoJSON property are "Justificación" / "Justification"; the tests of a field labelled almost like the header use `justificac` / "Justificaciones" and still give back the field's value. Regression guard. Mutant: `--file apps/web/src/utils/resultsExport.ts --find '[t("common:layerResults:commentHeader")]' --replace '["Comentario"]'`.
- [x] 2.5 Update `report.test.tsx`: the sheet's card is titled "Justificación", "Justification" in English, and a farm without one has no card. Regression guard. Mutant: `--file apps/web/src/utils/report/sections.tsx --find '{!!comment && (' --replace '{(!!comment || true) && ('`.

## 3. Project instructions

Files: CLAUDE.md

- [x] 3.1 In the invariant on farm data, "The user's result comments (`resultComments`, …)" reads "The user's justifications of the results (`resultComments`, …)". Nothing else in the paragraph changes.

## 4. Checks

- [x] 4.1 `git grep -niE 'comentario' -- apps` finds only the tests that prove the name is free (1.1).
- [ ] 4.2 From `apps/api`: `uv run pytest`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app`. From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test`. All exit 0.
