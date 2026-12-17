## Why

EUDR-8 (undp/monbo#200) added a "Polígonos excluidos del análisis" section to the PDF report. The
user who tested it asked to remove it: the farms left out already don't appear among the polygons
the report page offers, so listing them again in the PDF adds pages without information the reader
needs (undp/monbo#192, follow-up of module 3).

## What Changes

- The PDF report no longer has the excluded farms section, and the cover's index no longer lists it.
- The report stops receiving the excluded farms: `ReportDocument`, the PDF worker's protocol and
  `ReportContext` drop the `excludedFarms` field they only carried for that section.
- `ReportExcludedFarm`, `exclusionReasonText` and the `reportGeneration:excludedFarms` /
  `coverPage.index.excludedFarms` translation keys are removed.
- Unchanged: the analysis still leaves those farms out (`analysisExclusions`,
  `territorialAnalysisParams.excludedFarms`), and the results page still hides them.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `report-generation`: the requirement "The report lists the farms left out of the analysis" is
  removed.
- `eudr-acceptance`: F10 has no farm sheet and is not mentioned in the report (it was "listed
  among the farms left out").

## Impact

- Web only: `apps/web/src/utils/report.tsx`, `utils/report/sections.tsx`,
  `utils/analysisExclusions.ts`, `context/ReportContext.tsx`, `workers/reportPdfProtocol.ts`,
  `workers/reportPdf.worker.tsx`, the `reportGeneration.json` locales and their tests.
- No API, contract or infrastructure change.
