## Context

- An analysis records what it was run with in `territorialAnalysisParams` (`apps/web/src/context/DataContext.tsx:60-65`, initial value `:177-182`), set after `analyzeLayers` (`apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx:313-318`). The validation it used is stage 1's or, for a direct entry, one made then and not kept (`:288-291`).
- The report page builds a selection from `territorialAnalysisParams.excludedFarms` (`apps/web/src/context/ReportContext.tsx:234, 259-290`) and sends it to the PDF worker in three places (`:343, :375, :423`); the request type is in `apps/web/src/workers/reportPdfProtocol.ts:31, 49`, and the worker passes it to `ReportDocument` (`apps/web/src/workers/reportPdf.worker.tsx:74-101`).
- `ReportDocument` renders one `FarmSheetPage` per farm (`apps/web/src/utils/report.tsx:153-163`). The sheet's "País / Región" is a `DataItem` (`apps/web/src/utils/report/sections.tsx:624-629`), and `DataItem` already takes a `note` printed below the value (`sections.tsx:375-390`), as the assumed-area note does (`sections.tsx:630-640`).
- The worker's `t` loads every namespace; the report already prints `polygonValidation` texts through `geometryErrorText` (`apps/web/src/utils/analysisExclusions.ts:26-33`).
- `countryAlertOf`, `countryAlertText` and `countryAlertNote` come from `country-alert-validation-web` (`src/utils/countryAlerts.ts`).

## Goals / Non-Goals

**Goals:** the farm sheet shows the alert the analysed validation had for that farm, in every report shape.

**Non-Goals:** see the proposal.

## Decisions

### 1. Recorded with the analysis, not read from stage 1

`territorialAnalysisParams` gains `countryAlerts: CountryAlert[]` (initial `[]`). After `analyzeLayers`, the page stores `validation.countryAlerts.filter((alert) => !excludedIds.has(alert.farmId))`: the alerts of the farms analysed, from the validation that decided the exclusions.

Alternative rejected: reading `polygonsValidationResults` at report time. A direct entry has none, and stage 1 can be re-validated after the analysis; the report must match its run, like `excludedFarms`.

### 2. Carried like `excludedFarms`

- `ReportContext`'s selection adds `countryAlerts` (from the params) and includes them in its `key`, so a different set re-renders the report.
- `ReportPdfRequest` (both shapes in `reportPdfProtocol.ts`) adds `countryAlerts: CountryAlert[]`; the three `ReportContext` calls send `s.countryAlerts`; the worker passes them to `ReportDocument`.
- `ReportDocument` takes `countryAlerts?: CountryAlert[]` (default `[]`) and passes `countryAlert={countryAlertOf(countryAlerts, farm.id)}` to each `FarmSheetPage`.

### 3. The sheet

`FarmSheetPage` takes `countryAlert?: CountryAlert | null`. The "País / Región" `DataItem` gets `note={countryAlert ? \`${countryAlertText(countryAlert, t)}. ${countryAlertNote(t)}.\` : undefined}` (the tests pin `countryAlert ?`). Same style as the assumed-area note; no new font size.

Spanish: "Fuera del país declarado (PE). Límite aproximado (Natural Earth 1:50m)." English: "Outside the declared country (PE). Approximate border (Natural Earth 1:50m)."

## API contract

N/A: no API change; reads `countryAlerts` defined in `validate-farm-country-api`.

## Data shape

`DataContext.territorialAnalysisParams.countryAlerts: CountryAlert[]`, in the browser only (no farm data reaches the server; `CLAUDE.md` invariant). `ReportPdfRequest.countryAlerts`, posted to the in-browser worker.

## Signal tracing

Signal: the country alert.

- **Emitter:** the API (`validate-farm-country-api`), recorded by the analysis page into `territorialAnalysisParams.countryAlerts`.
- **Consumer:** `ReportDocument` → `FarmSheetPage` prints it.
- **State change:** none: the verdict, the layers' results and the exclusions don't read it.
- **External record:** the farm's sheet in the PDF, the record the operator files.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `src/context/DataContext.tsx`, `src/test/renderWithData.tsx` | A new required field breaks every initialisation that lacks it (`tsc`). | `DataContext.tsx:177-182`; `renderWithData.tsx:20-22` |
| `src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx` | A stale request must not write params (`isCurrent()` guard); the alerts must be set in the same `setTerritorialAnalysisParams` call as the results. | `:309-318` |
| `src/context/ReportContext.tsx` | The selection's `key` decides re-renders; leaving the alerts out of it keeps a stale PDF. | `:267-276` |
| `src/workers/reportPdfProtocol.ts`, `src/workers/reportPdf.worker.tsx` | A field missing in one of the two request shapes drops the alert from the ZIP or the preview only. | `reportPdfProtocol.ts:31, 49`; `ReportContext.tsx:343, 375, 423` |
| `src/utils/report.tsx`, `src/utils/report/sections.tsx` | Font sizes are exempt from the type-scale test here, but the report has its own styles; reuse `DataItem`'s note style. | `CLAUDE.md`, "Web"; `sections.tsx:375-390` |

## Risks / Trade-offs

- [An analysis made before this change has no `countryAlerts`] → State is per tab and dropped on refresh (`CLAUDE.md` invariant); the initial value is `[]`.
