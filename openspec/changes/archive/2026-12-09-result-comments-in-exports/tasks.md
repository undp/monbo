## 1. Builders

Files: apps/web/src/utils/resultsExport.ts, apps/web/src/utils/resultsExport.test.ts, apps/web/src/utils/geojson.ts, apps/web/src/utils/geojson.test.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 1.1 Add `common:layerResults.commentHeader` to both locales (design D5).
- [x] 1.2 `buildLayerSheets` takes `comments: ResultComments = {}` and writes the trailing column
  (design D2).
- [x] 1.3 `generateGeoJsonFarmsDataWithLayerAnalysis` takes `comments: ResultComments = {}` and
  adds the property (design D3).
- [x] 1.4 Tests in `resultsExport.test.ts`: with a comment on one of two farms, the last header is
  "Comentario" (and "Comment" in English), the commented row ends with it and the other with "";
  without comments the headers and rows equal today's; an export with comments uploads again with
  the same farms (as "uploads the deforestation export again with every farm", `:316`).
  Tripwires:
  - fix: `falsify.mjs --file apps/web/src/utils/resultsExport.ts --find "...(withComments ? [comments[farm.id] ?? \"\"] : [])" --replace "" --test apps/web/src/utils/resultsExport.test.ts`
  - regression guard (no column without comments): `falsify.mjs --file apps/web/src/utils/resultsExport.ts --find "farmsData.some(({ id }) => !!comments[id])" --replace "true" --test apps/web/src/utils/resultsExport.test.ts`
- [x] 1.5 Tests in `geojson.test.ts`: the commented feature has the property under the localized
  name and the other has none; called without comments, no feature has it. Tripwires:
  - fix: `falsify.mjs --file apps/web/src/utils/geojson.ts --find "comments[farm.id] ? {" --replace "false ? {" --test apps/web/src/utils/geojson.test.ts`
  - regression guard: `falsify.mjs --file apps/web/src/utils/geojson.ts --find "comments[farm.id] ? {" --replace "true ? {" --test apps/web/src/utils/geojson.test.ts`

## 2. Callers and the PDF link guard

Files: apps/web/src/components/page/territorialAnalysis/DownloadPageData.tsx, apps/web/src/components/page/territorialAnalysis/DownloadPageData.test.tsx, apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx, apps/web/src/components/page/reportGeneration/DownloadFormatModal.test.tsx, apps/web/src/utils/report.test.tsx

Disjoint from group 1 except that it calls the builders group 1 changes.

- [x] 2.1 `DownloadPageData` and `DownloadFormatModal` each read the comments in a statement of its
  own, `const { resultComments } = useContext(DataContext);`, pass `resultComments` as the
  builders' last argument (both builders in `DownloadPageData`, the GeoJSON one in
  `DownloadFormatModal`) and add it to those callbacks' deps (design D4).
- [x] 2.2 Tests: in `DownloadPageData.test.tsx`, with a comment in the context, the Excel and the
  GeoJSON carry it (next to "keeps in the Excel an analysed layer whose category was disabled",
  `:66`); in `DownloadFormatModal.test.tsx`, the report's GeoJSON carries a ticked farm's comment.
  Tripwires (fix):
  - `falsify.mjs --file apps/web/src/components/page/territorialAnalysis/DownloadPageData.tsx --find "const { resultComments } = useContext(DataContext);" --replace "const resultComments = {};" --test apps/web/src/components/page/territorialAnalysis/DownloadPageData.test.tsx`
  - `falsify.mjs --file apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx --find "const { resultComments } = useContext(DataContext);" --replace "const resultComments = {};" --test apps/web/src/components/page/reportGeneration/DownloadFormatModal.test.tsx`
- [x] 2.3 Regression guard in `utils/report.test.tsx`, beside the link test "link every printed line to the whole URL" (`:1038`): a sheet
  rendered for a farm with the comment "Acta reservada" has a GeoJSON `LINK` whose decoded `src`
  does not contain "Acta reservada". Mutant (the comment put into the link):
  - `falsify.mjs --file apps/web/src/utils/report/sections.tsx --find "encodeURIComponent(JSON.stringify(geojsonData))" --replace "encodeURIComponent(JSON.stringify({ ...geojsonData, comment }))" --test apps/web/src/utils/report.test.tsx`

## 3. Close

Files: openspec/changes/result-comments-in-exports/**

- [x] 3.1 `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm exec vitest run` on the touched test
  files plus `src/locales/locales.test.ts`, from `apps/web`.
- [x] 3.2 Archive the change and commit it in one commit.
