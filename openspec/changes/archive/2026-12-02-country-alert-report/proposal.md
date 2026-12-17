## Why

The PDF report is the evidence a due-diligence statement rests on, and the person who signs it must see when a farm lies outside its declared country or across a border (EUDR-11, undp/monbo#203; answer 3(a) of 2026-12-02). After `country-alert-validation-web` the alert shows only in module 1.

## What Changes

- An analysis records the country alerts of the farms it analysed, next to the farms it left out (`territorialAnalysisParams` in `DataContext`), from the same validation it used: stage 1's or the direct entry's.
- The report carries those alerts to the PDF worker; each farm's sheet adds, under "País / Región", the alert and the caveat: "Fuera del país declarado (PE). Límite aproximado (Natural Earth 1:50m)." (and the English version). A farm without an alert shows nothing new.
- Per-farm reports (the ZIP) and the large report's preview carry the same alerts.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `report-generation`: the farm sheet shows the farm's country alert.

## Non-goals

- Alerts on the cover, in the excluded-farms page, in the methodology page or in the exported GeoJSON/CSV.
- Re-validating at report time: the report shows what the analysis was run with.

## Impact

Web only: `src/context/DataContext.tsx`, `src/test/renderWithData.tsx`, `src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx`, `src/context/ReportContext.tsx`, `src/workers/reportPdfProtocol.ts`, `src/workers/reportPdf.worker.tsx`, `src/utils/report.tsx`, `src/utils/report/sections.tsx`, and their tests.
