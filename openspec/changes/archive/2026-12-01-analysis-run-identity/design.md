## Context

The report is built in the browser (CLAUDE.md, "The PDF report is built in the browser") from the
flow state in `DataContext`; nothing about the flow is kept on the server (CLAUDE.md, "No farm data
is kept on the server, and there is no database"). The results arrive at
`TerritorialAnalysisLayersPageContent.tsx:312` (`setTerritorialAnalysisResults(response)`), set
together with `territorialAnalysisParams` (`:313-317`). The report page (`context/ReportContext.tsx`)
derives a `Selection` (`:56-73`) and sends render requests to the PDF worker with the farms, maps,
results, config and the excluded farms (`:319-331`, `:350-362`, `:402-409`). The worker
(`workers/reportPdf.worker.tsx`) renders `ReportDocument` (`utils/report.tsx:82-109`) and builds the
ZIPs (`:127`, `:177`).

#212 (EUDR-8) carried `excludedFarms` along exactly this path: `territorialAnalysisParams` →
`Selection` → `ReportPdfRequest` / `ZipCommand.start` → `renderDocument` → `ReportDocument`. This
change follows the same path for the run.

## Goals / Non-Goals

**Goals:**

- One identity per successful analysis, created in the browser, kept with the results.
- Every PDF and ZIP of the report knows the run it shows; a PDF is never reused across runs.
- The ZIPs carry the ID without renaming them (names fixed by #169, spec "Report downloads are
  named for Monbo").

**Non-Goals:**

- Printing the run on the PDF (cover, footer), the PDF metadata and the layer dataset rows: change
  `report-traceability`.
- The ID in the GeoJSON or Excel exports (EUDR-9 owns `utils/download.ts`; question 5 of Puerta 1).
- Persisting runs anywhere (no database by design); a page reload drops the run with the flow.
- The Monbo version: it is read from `GET /config` at render time in `report-traceability`, not
  stored in the run.

## Decisions

1. **The run is its own `DataContext` field, `analysisRun: AnalysisRun | null`, not a field of
   `territorialAnalysisParams`.** 48 test literals in 21 test files spell
   `territorialAnalysisParams: { … }` in full; a new required field there would touch all of them.
   A separate kept field (`useKeptState("analysisRun", null)`, added to `KeptKey` at
   `context/DataContext.tsx:231`) touches only `makeDataContext` (`test/renderWithData.tsx:13-30`).
   It is set in the same block as the results (`TerritorialAnalysisLayersPageContent.tsx:312-317`)
   and cleared where the results are dropped by the provider: `invalidateAnalysis`
   (`DataContext.tsx:339-345`) and `resetAnalysis` (`:387-...`). The two upload pages that set the
   results to `null` (`TerritorialAnalysisUploadDataPageContent.tsx:92`,
   `PolygonsValidationUploadDataPageContent.tsx:153`) leave a run without results, which nothing
   reads (the report requires results) and the next analysis replaces. Alternative rejected: put
   the run inside `territorialAnalysisParams` (test churn, no behavioural gain).

2. **Shape:** `interface AnalysisRun { id: string; analyzedAt: string }` in new
   `utils/analysisRun.ts`, with `newAnalysisRun(now = new Date())` returning
   `{ id: randomUuid(), analyzedAt: now.toISOString() }`. `analyzedAt` is an ISO instant (UTC) so it
   is structured-cloneable for the worker and formatted per language/time zone only when printed.

3. **One UUID generator.** `randomUuid` (`utils/usageSession.ts:40-54`, with the fallback for
   insecure contexts where `crypto.randomUUID` is missing) moves to new `utils/randomUuid.ts`,
   exported, and `usageSession.ts` imports it. The existing test
   `usageSession.test.ts:70` ("works without crypto.randomUUID") keeps covering the fallback through
   `readUsageSession`; `randomUuid.test.ts` adds direct tests.

4. **Report wiring.** `ReportContext` reads `analysisRun` from `DataContext`; `selection` is `null`
   without a run (as it is without results), and `Selection` gets `run: AnalysisRun`. `run.id`
   joins the selection `key` (`ReportContext.tsx:262-266`), so `previewRef`/`completeRef`
   (`:509`, `:531`, `:585`) never hand out a PDF of another run; it does not join `imagesKey`
   (`:245`): the images depend on the layers' versions, not on the run. `ReportPdfRequest` and
   `ZipCommand` `start` get `run: AnalysisRun`; the worker passes it to `renderDocument` and
   `ReportDocument` gets a required `run` prop (unused for printing until `report-traceability`).

5. **ZIP comment.** Both `generateAsync` calls (`reportPdf.worker.tsx:127`, `:177`) pass
   `comment: \`Monbo analysis ${run.id}\``. JSZip writes it as the ZIP's end-of-central-directory
   comment; `JSZip.loadAsync(blob)` reads it back as `zip.comment`, which is what the test asserts.
   Alternative rejected: renaming `monbo-reports.zip` or the inner `report_farm_<id>.pdf` (names
   decided in #169) or adding a manifest file to the ZIP (more surface, no reader asked for it).

## Data shape / API contract / cross-stack wiring

- Data shape: `AnalysisRun { id: string /* UUID v4 */; analyzedAt: string /* ISO instant */ }`,
  browser memory only.
- API contract: N/A, no route or model changes; `openapi.json` and `schema.d.ts` untouched.
- Cross-stack wiring: N/A, web only.

## Hazards (per file to be touched)

- `context/DataContext.tsx`: a field added to state but not to `KeptKey` is lost on a language
  switch (provider remounts, `DataContext.tsx:225-230`); `resetDataStoreForTests` clears every
  kept key, so a kept field needs no extra reset. Evidence: 1bf0355.
- `components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx`: a stale response
  must not write state (`isCurrent()` checks at `:308-310`); the run must be created after that
  check, or a superseded analysis would replace the current run.
- `context/ReportContext.tsx`: the render cache is keyed by `selection.key`; anything that changes
  the PDF's content and is left out of the key is served stale (1bf0355 fixed this for layer texts).
- `workers/reportPdfProtocol.ts`: everything must be structured-cloneable (`:11-13`); the run is
  two strings.
- `workers/reportPdf.worker.tsx`: the large ZIP job keeps per-job state in `ZipJob` (`:134-143`);
  the run must live there for `add` and `finish`.
- `utils/report.tsx`: none known beyond the prop being required.
- `utils/usageSession.ts`: the insecure-context fallback must keep its version-4 bits
  (`:44-45`).
- `utils/randomUuid.ts`, `utils/analysisRun.ts`: new files, no history.
- `test/renderWithData.tsx`, `test/factories.ts`: shared by every web test; defaults must keep
  existing tests valid.

## Signal tracing

The run ID is a signal from the analysis to the report.

- Emitter: `TerritorialAnalysisLayersPageContent` on a successful, current analysis.
- Consumer: `ReportContext` (selection key and render requests) → worker → `ReportDocument`; the
  ZIP comment. `report-traceability` prints it.
- State change: `DataContext.analysisRun`; the report's render cache key.
- External record: the ZIP comment now; the PDF's printed ID and metadata in `report-traceability`.

## Risks / Trade-offs

- [The run outlives results set to `null` by an upload page] → nothing reads a run without results,
  and the next analysis replaces it; the report requires both.
- [16 files, above the 15-file guide] → one data path end to end (state → page → worker →
  document); splitting it leaves a field carried halfway with nothing reading it. Four of the files
  are tests and two are test helpers.

## Migration Plan

None: browser state only; a deploy drops nothing that persists.
