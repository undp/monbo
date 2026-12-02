## Why

An operator must be able to cite a Monbo report and keep it for five years (Reg. (EU) 2023/1115,
art. 10(2)(g) and 12(5)), and complementary documents cite it by an identifier. Today an analysis
run has no identity: nothing records which run a PDF came from or when that run happened, so two
PDFs cannot be tied to the same analysis (unit EUDR-7 of undp/monbo#192, sub-issue #199).

## What Changes

- Each successful analysis (stage 2 "Analizar", or a recalculation) creates an **analysis run**:
  a random UUID and the instant the analysis finished, generated in the browser. It is kept in
  `DataContext` next to the results, never sent to or stored on the server.
- The run is replaced by every new analysis, and dropped with the results (invalidated analysis,
  new flow).
- The report page carries the run to the PDF worker with every render request (preview, complete
  PDF, separated ZIP, large-report ZIP), and `ReportDocument` receives it. A rendered PDF is
  reused only for the same run.
- The report ZIPs (`monbo-reports.zip`, separated and large) carry the run's ID in the ZIP
  comment. File names do not change.
- The UUID generator of `usageSession.ts` (with its insecure-context fallback) moves to a shared
  helper, used by both.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `report-generation`: a report is tied to the analysis run it shows; its ZIPs carry the run's ID.
- `territorial-analysis`: a successful analysis creates a new analysis run, kept with its results.

## Impact

- Web only (`apps/web`): `context/DataContext.tsx`, the stage 2 layers page, `context/ReportContext.tsx`,
  the PDF worker and its protocol, `utils/report.tsx`, `utils/usageSession.ts`, new
  `utils/randomUuid.ts` and `utils/analysisRun.ts`, test helpers.
- No API, contract, environment variable or dependency change. No farm data reaches the server.
- What the PDF prints (cover, footer, layer pages, PDF metadata) is the next change,
  `report-traceability`.
