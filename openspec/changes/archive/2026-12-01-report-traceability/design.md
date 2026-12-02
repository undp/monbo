## Context

After `analysis-run-identity`, `ReportDocument` (`apps/web/src/utils/report.tsx:82`) receives
`run: AnalysisRun` (`{ id, analyzedAt }`) for every PDF, in the worker and in the preview. The
worker already sets the runtime config from `GET /config` before rendering
(`workers/reportPdf.worker.tsx:104`, `:152`), so `getRuntimeConfig().monboVersion`
(`config/runtime.ts:32`) is readable while the report renders, as the thresholds already are.
EUDR-1 (#210) added `datasetVersion` and `datasetReleaseDate` to every layer (`api/schema.d.ts:842-851`);
GFW and TMF carry `GFC-2023-v1.11` and `TMF v1_2023` with no release date
(`apps/api/app/maps/index.json`, ids 0 and 1). EUDR-1's decision (comment on #192, 2026-11-26)
left `publishDate` in the contract until EUDR-7 decides what the report prints.

What the report prints today:

- Cover: "Fecha del reporte" with `new Date()` (`utils/report/sections.tsx:232-237`).
- Footer (`sections.tsx:94-114`): page number on the left (none on the cover), "Análisis realizado
  por" and the logo on the right; called by every page (`:276`, `:316`, `:566`, `:629`, `:814`,
  `:930`).
- Scope page attributes: `SCOPE_ATTRIBUTES` (`:819-827`), with `publishDate`; labels from
  `territorialAnalysis:mapsInfoModal:<attribute>` (`:875`), value `map[attribute] ?? "N/D"` (`:904`).
- Map page: `mapPage.satelliteDisclaimer` only when the image has the satellite background
  (`:621-625`).
- `<Document>` (`report.tsx:118`) sets no title, subject, keywords or creator.

## Goals / Non-Goals

**Goals:** print the analysis run (ID, date and time, Monbo version) on the cover, the ID on every
page and in the PDF's properties, each layer's dataset version and release date, and a fixed note
on the satellite background's source and unknown capture date.

**Non-Goals:**

- The stage 2 layer modal (`components/page/territorialAnalysis/MapsDetailsModal.tsx:44`) and the
  admin's `publishDate` field: unchanged (follow-up: retire `publishDate` from the contract).
- The methodology page's layer table (`sections.tsx:784-812`), whose "Período" column EUDR-2
  rewrites: no new column there, to stay out of EUDR-2's lines.
- The GeoJSON/Excel exports (EUDR-9).
- The PDF generation date: not printed (two PDFs of one analysis stay identical in what they say).

## Decisions

1. **Explicit props, no React context.** The report's components are "pure functions of their
   props (no hooks)" (`test/pdfTree.ts:6`): the test tree expander calls components directly, so a
   context would not resolve there. `Footer` gets `runId: string`, and each page component
   (`CoverPage`, `ExcludedFarmsPage`, `FarmSheetPage`, `MapPage`, `MethodologyPage`,
   `LayerScopePages`) gets `runId: string` and passes it to its `Footer`. `CoverPage` gets the
   whole `run: AnalysisRun`. Alternative rejected: a module-level "current run" like the runtime
   config: the worker interleaves renders and ZIP jobs across `await`s, so a global run could leak
   between them.

2. **Footer layout.** The left column becomes a stacked `View`: the page number (numbered pages
   only) above the line "ID del análisis: <id>", in a new style `footerIdText` (font size 8, same
   colour and opacity as `footerLightText`, `styles.ts:364-368`). The row keeps
   `alignItems: "flex-end"` (`styles.ts:361`), so the two short lines fit the logo's 20 px height
   and the footer does not grow into the page's 60 pt bottom padding (`styles.ts:83-84`). The ID is
   a static `<Text>` (not inside the page number's `render` prop) so `pdfTree` tests can read it.
   Alternative rejected: one line "Página n de N · ID …": with the 100 px logo it leaves about
   245 pt, too tight for 53 characters at the footer's 10 pt.

3. **Analysis date and time.** New `analysisDateTimeByLanguage(iso, language)` in `utils/dates.ts`:
   Spanish `dd 'de' MMMM 'de' yyyy, HH:mm '(UTC'xxx')'`, English `MMMM do, yyyy, HH:mm '(UTC'xxx')'`,
   in the browser's time zone (the worker shares it). Example: `01 de diciembre de 2026, 14:32
   (UTC-05:00)`. Alternatives rejected: UTC only (operators read local time; the offset keeps it
   unambiguous), date without time (two runs on one day are indistinguishable).

4. **Monbo version** is read at render time with `getRuntimeConfig().monboVersion`, the same value
   `GET /config` returned at page load (a reload drops the flow, so it is the version the analysis
   ran with). It is not stored in the run.

5. **Scope rows.** `SCOPE_ATTRIBUTES` replaces `"publishDate"` with `"datasetVersion"` and
   `"datasetReleaseDate"`, in that order, after `"updateFrequency"`. Their labels come from the new
   `reportGeneration:traceability` block (the other rows keep `territorialAnalysis:mapsInfoModal`);
   their values are `datasetVersion` as is and `longFormatDateByLanguage(datasetReleaseDate)`, or
   `traceability.notReported` when `null`. Alternative rejected: keep `publishDate` beside them:
   for every layer but IDEAM it is `null` (N/D), and IDEAM's ("June-July of the following year,
   approximately") is an update cadence, already covered by "Frecuencia de actualización".

6. **Satellite note.** A second caption line, `traceability.satelliteSource`, right after the
   existing `mapPage.satelliteDisclaimer`, under the same `satelliteBackground` condition. The
   existing key is untouched (fewer conflicts).

7. **PDF properties.** `<Document title subject keywords creator producer>`: title
   `traceability.pdfTitle`, subject `"<analysisId label>: <id>"`, keywords `<id>`, creator and
   producer `Monbo <version>`.

8. **Texts.** One new block, `traceability`, at the end of `locales/{es,en}/reportGeneration.json`:
   `analysisId`, `analysisDate`, `monboVersion`, `datasetVersion`, `datasetReleaseDate`,
   `notReported`, `satelliteSource`, `pdfTitle`. `phrases.reportDate` is removed from both locales
   (its only use is `sections.tsx:233`).

## Data shape / API contract / cross-stack wiring

- Data shape: N/A, reads `AnalysisRun` (previous change) and existing `MapData`/`ConfigData` fields.
- API contract: N/A, no route or model changes.
- Cross-stack wiring: N/A, web only; the fields were wired by EUDR-1.

## Hazards (per file to be touched)

- `utils/report/sections.tsx`: hot file (EUDR-2, 4, 5, 6 change it); keep edits to the cover, the
  footer, the scope attributes and the map caption, and rebase on whatever merged first. Every text
  style must use a registered Roboto weight (spec "The report renders every text style it uses";
  `report.tsx:34-55`).
- `utils/report/styles.ts`: the footer is `position: "absolute"` (`:354-362`); a taller footer
  overlaps wrapped content.
- `utils/report.tsx`: the `<Document>` props must be plain strings; a missing `subject`/`keywords`
  is silent.
- `utils/dates.ts`: `toCalendarDate` (`:10-13`) treats `yyyy-mm-dd` as local midnight; an instant
  must go through `new Date(iso)`. Tests must pin the zone (`test/timeZone.ts`, `inTimeZone`).
- `locales/{es,en}/reportGeneration.json`: same keys in both (`locales/locales.test.ts`); new keys
  in their own block (orchestration #192, "Conflictos en reportGeneration.json").
- `utils/report.test.tsx`, `utils/dates.test.ts`: no known hazard.

## Signal tracing

Printed traceability is an external record, not a new signal: the run ID signal was traced in
`analysis-run-identity`. Emitter: `ReportDocument` pages; Consumer: the human reading or citing the
PDF (and PDF viewers reading its properties); State change: N/A (printing changes no state);
External record: the PDF itself.

## Risks / Trade-offs

- [Six page signatures in a hot file] → one prop each, mechanical to rebase.
- [Browser time zone differs between two PDFs of the same run opened on other machines] → the
  offset is printed, so the instant is unambiguous.
- [A dataset version left `null` by a country admin reads "No informada por la fuente" though the
  source may publish one] → the admin form already has the field (EUDR-1); Q2 of #192 tracks the
  national layers.
