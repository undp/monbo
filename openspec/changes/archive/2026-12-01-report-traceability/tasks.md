Requires `analysis-run-identity` (the `run` prop of `ReportDocument`, `makeAnalysisRun`). Groups
1, 2 and 3 write disjoint files; group 4 holds the tests. Run tests from `apps/web` with
`pnpm exec vitest run <path>`. Every tripwire pins new behaviour (red pre-change: the text or
helper does not exist yet); mutants run with `falsify.mjs` on the post-change tree.

## 1. Texts

Files: apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 1.1 Add a last block `"traceability"` to both files:
  es — `analysisId` "ID del análisis", `analysisDate` "Fecha del análisis", `monboVersion`
  "Versión de Monbo", `datasetVersion` "Versión del dataset", `datasetReleaseDate` "Fecha de
  publicación del dataset", `notReported` "No informada por la fuente", `satelliteSource` "Imagen
  de fondo: Google Maps. Google no informa la fecha de captura de esta imagen.", `pdfTitle`
  "Reporte de análisis territorial";
  en — "Analysis ID", "Analysis date", "Monbo version", "Dataset version", "Dataset release date",
  "Not reported by the source", "Background image: Google Maps. Google does not report when this
  image was captured.", "Territorial analysis report".
- [x] 1.2 Remove `phrases.reportDate` from both files (only use: the cover row replaced in 3.2).

## 2. Date and time of the analysis

Files: apps/web/src/utils/dates.ts, apps/web/src/utils/dates.test.ts

- [x] 2.1 `analysisDateTimeByLanguage(iso: string, language: string)` in `utils/dates.ts`, from
  `new Date(iso)`: es `"dd 'de' MMMM 'de' yyyy, HH:mm '(UTC'xxx')'"` (locale `es`), en
  `"MMMM do, yyyy, HH:mm '(UTC'xxx')'"` (locale `enUS`).
- [x] 2.2 Test in `dates.test.ts` with `inTimeZone("America/Bogota")`:
  `"2026-12-01T19:32:00.000Z"` → es `"01 de diciembre de 2026, 14:32 (UTC-05:00)"`, en
  `"December 1st, 2026, 14:32 (UTC-05:00)"`; and in `"UTC"` → `"… 19:32 (UTC+00:00)"`. Fix tripwire,
  mutant: `--file apps/web/src/utils/dates.ts --find ", HH:mm '(UTC'xxx')'\"" --replace "\""`
  (the Spanish pattern; first occurrence must be single-site — if both patterns share the
  literal, write the es pattern as `"dd 'de' MMMM 'de' yyyy', 'HH:mm '(UTC'xxx')'"` so the find is
  unique).

## 3. The report prints the run, the version and the datasets

Files: apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report/styles.ts, apps/web/src/utils/report.tsx

- [x] 3.1 `styles.ts`: `footerIdText` (fontSize 8, same colour/opacity/weight as `footerLightText`)
  and a `footerLeft` column style (`flexDirection: "column"`).
- [x] 3.2 `sections.tsx` `Footer`: new `runId: string` prop; the left side is a `View`
  (`footerLeft`) with the page-number `Text` (numbered pages only, unchanged) above a static
  `<Text style={styles.footerIdText}>{\`${t("reportGeneration:traceability:analysisId")}: ${runId}\`}</Text>`.
  Every page component (`CoverPage`, `ExcludedFarmsPage`, `FarmSheetPage`, `MapPage`,
  `MethodologyPage`, `LayerScopePages`) takes `runId: string` and passes it to its `Footer`.
- [x] 3.3 `CoverPage`: takes `run: AnalysisRun`; replace the "Fecha del reporte" row with three
  rows in the same style: `traceability.analysisId` → `run.id`, `traceability.analysisDate` →
  `analysisDateTimeByLanguage(run.analyzedAt, language)`, `traceability.monboVersion` →
  `getRuntimeConfig().monboVersion`. The cover no longer calls `new Date()`.
- [x] 3.4 `SCOPE_ATTRIBUTES`: replace `"publishDate"` with `"datasetVersion", "datasetReleaseDate"`.
  Their label is `t(\`reportGeneration:traceability:${attribute}\`)` (others unchanged); value
  `map.datasetVersion ?? notReported` and
  `map.datasetReleaseDate ? longFormatDateByLanguage(map.datasetReleaseDate, language) : notReported`,
  with `notReported = t("reportGeneration:traceability:notReported")`.
- [x] 3.5 `MapPage`: inside the existing `satelliteBackground &&` caption, add a second caption
  `Text` with `traceability.satelliteSource` after `mapPage.satelliteDisclaimer`.
- [x] 3.6 `report.tsx`: pass `run` to `CoverPage` and `runId={run.id}` to every page; set
  `<Document title={t("reportGeneration:traceability:pdfTitle")} subject={\`${t("reportGeneration:traceability:analysisId")}: ${run.id}\`} keywords={run.id} creator={\`Monbo ${getRuntimeConfig().monboVersion}\`} producer={\`Monbo ${getRuntimeConfig().monboVersion}\`}>`.

## 4. Tests

Files: apps/web/src/utils/report.test.tsx, apps/web/src/components/reusable/RuntimeConfigGate.test.tsx

- [x] 4.1 `report.test.tsx`, cover (with `inTimeZone("America/Bogota")`,
  `makeRuntimeConfig({ monboVersion: "2.1.0" })`, `makeAnalysisRun()` and the system date frozen on
  2026-12-02): the cover reads "ID del análisis: 3f0c2a7e-…", "Fecha del análisis: 01 de diciembre
  de 2026, 14:32 (UTC-05:00)", "Versión de Monbo: 2.1.0", and not "02 de diciembre"; the English
  cover reads the English labels. Fix tripwires, mutants:
  `--file apps/web/src/utils/report/sections.tsx --find "analysisDateTimeByLanguage(run.analyzedAt, language)" --replace "analysisDateTimeByLanguage(new Date().toISOString(), language)"`
  and
  `--file apps/web/src/utils/report/sections.tsx --find "{getRuntimeConfig().monboVersion}" --replace "{\"\"}"`
  (write the cover's value exactly as `{getRuntimeConfig().monboVersion}` so this find is
  single-site).
- [x] 4.2 `report.test.tsx`, footer: every page of `pagesText(renderReport())` (cover, excluded
  farms, sheets, maps, methodology, scope) contains "ID del análisis: <id>"; two documents rendered
  with the same run carry the same ID, two runs carry different ones. Layout (`layoutPages` /
  `printedLines`): on a numbered page the ID prints on one line, the page number still prints, and
  the footer's lines stay below the page's content box. Fix tripwire, mutant:
  `--file apps/web/src/utils/report/sections.tsx --find "{\`\${t(\"reportGeneration:traceability:analysisId\")}: \${runId}\`}" --replace "{\"\"}"`.
- [x] 4.3 `report.test.tsx`, scope page: a GFW map built with
  `makeMap({ datasetVersion: "GFC-2023-v1.11", datasetReleaseDate: null, publishDate: null })`
  reads "Versión del dataset GFC-2023-v1.11" and "Fecha de publicación del dataset No informada por
  la fuente", and no "Fecha de publicación N/D"; with `datasetReleaseDate: "2024-04-15"` it reads
  "15 de abril de 2024"; English labels in English. Fix tripwire, mutant:
  `--file apps/web/src/utils/report/sections.tsx --find "\"datasetVersion\", \"datasetReleaseDate\"" --replace "\"publishDate\""`.
- [x] 4.4 `report.test.tsx`, map page: with `satelliteBackground: true` each map page has the
  Google source note; with `false`, no page mentions it. Fix tripwire, mutant:
  `--file apps/web/src/utils/report/sections.tsx --find "t(\"reportGeneration:traceability:satelliteSource\")" --replace "\"\""`.
- [x] 4.5 `report.test.tsx`, PDF properties: the `DOCUMENT` node of `pdfTree(renderReport())` has
  `title` "Reporte de análisis territorial", `subject` "ID del análisis: <id>", `keywords` "<id>",
  `creator` "Monbo 2.1.0". Fix tripwire, mutant:
  `--file apps/web/src/utils/report.tsx --find "keywords={run.id}" --replace ""`.
- [x] 4.6 `RuntimeConfigGate.test.tsx` (mocks `@/api/config` as today): once `getConfig` resolves
  with `monboVersion: "2.1.0"`, `getRuntimeConfig().monboVersion` is `"2.1.0"` — the value the
  report prints. If an existing test already asserts the loaded config, extend it instead of adding
  one. Regression guard, mutant: none in this change's code (the gate is unchanged); falsify with
  `--file apps/web/src/components/reusable/RuntimeConfigGate.tsx --find "setRuntimeConfig(" --replace "void ("`
  if that literal is single-site, else note `NOT_APPLICABLE` in the report.
- [x] 4.7 Keep green: the whole web suite (`locales.test.ts` parity, `typeScale.test.ts` — the
  report is exempt), `pnpm exec tsc --noEmit`, `pnpm run lint`.

Not to do: change the methodology page's layer table or `layerPeriod` (EUDR-2); touch
`MapsDetailsModal.tsx` or the admin; edit `mapPage.satelliteDisclaimer`; print the PDF generation
date.
