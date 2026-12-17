## Context

- The report is built in the browser, in a worker. `ReportDocument`
  (`apps/web/src/utils/report.tsx:80-160`) renders the cover, then per farm its sheet and map
  pages, then the methodology and scope pages. The cover's index is a fixed list of anchors
  (`apps/web/src/utils/report/sections.tsx:44-48`, `:174-178`).
- `ReportContext` builds the selection and the worker request
  (`apps/web/src/context/ReportContext.tsx:223-256` selection, `:283-310` render, `:366-379`
  ZIP start). The worker renders a complete PDF, or one PDF per farm
  (`apps/web/src/workers/reportPdf.worker.tsx:72-125`), and runs ZIP jobs whose shared state comes
  from the `start` command (`reportPdf.worker.tsx:128-200`, `workers/reportPdfProtocol.ts:35-52`).
- The worker loads only the `reportGeneration`, `common` and `territorialAnalysis` namespaces
  (`reportPdf.worker.tsx:33`).
- After `exclude-invalid-geometries-from-analysis`, `territorialAnalysisParams.excludedFarms` holds
  each excluded farm's ID and reason, and `geometryErrorText` (made safe for `polygon_with_holes` by `flag-farms-with-holes`) words a
  geometry error with the `polygonValidation` keys.
- Report tests lay the PDF out and read its printed lines (`apps/web/src/utils/report.test.tsx:1-33`,
  `@/test/pdfLayout`); the worker has its own tests (`workers/reportPdf.worker.test.tsx:55-80`).

## Goals / Non-Goals

**Goals:**
- One section, after the cover, listing every excluded farm with ID, producer and reason, in both
  PDF shapes and both languages.

**Non-Goals:**
- Listing farms the user unticked on the report page (decision 3a).
- Excluded farms in the Excel/CSV result exports, or a notice on the results page.
- Changing the farm sheets, the methodology or the scope pages.

## Decisions

1. **What travels to the worker:** `ReportExcludedFarm { farmId: string; producer: string;
   reason: ExclusionReason }`, built in `ReportContext` from `territorialAnalysisParams.excludedFarms`
   and `farmsData` (for the producer, as the farm sheet shows it: "<producerId> / <producer>" or whichever exists,
   `apps/web/src/utils/report/sections.tsx:353-356`), in the order stored (upload order). Rejected: sending whole
   `FarmData` objects (geometry the page doesn't draw, bigger messages).
2. **Reason in words in one place:** `exclusionReasonText(reason, t)` in
   `utils/analysisExclusions.ts` → `geometryErrorText(reason.inconsistency, t)` (`apps/web/src/utils/geometryErrors.ts:52-67`) for a geometry error,
   `t("reportGeneration:excludedFarms:overlapNotValidated")` for an overlap. The worker adds
   `polygonValidation` to `NAMESPACES` so the geometry wording is the stage 1 wording. Rejected:
   duplicating the geometry texts under `reportGeneration` (two wordings that drift).
3. **`ExcludedFarmsPage` in `sections.tsx`,** its own component (other EUDR units edit the file),
   `wrap`ping like the other list pages, with `REPORT_ANCHORS.excludedFarms` and the shared
   `Footer`. `ReportDocument` takes `excludedFarms` (default `[]`) and renders the page after
   `CoverPage` only when non-empty; `CoverPage` takes `hasExcludedFarms` and adds the index entry
   only then.
4. **Both PDF shapes:** `ReportPdfRequest` gains `excludedFarms`; the `start` ZIP command gains
   `excludedFarms`, kept in `ZipJob` and passed to every farm's render. The `perFarm` request path
   passes it to each document as well.
5. **Cache keys:** the selection's `key` and `imagesKey`-independent render key include the
   excluded farm IDs and reasons' kinds, so a new analysis that changes them renders again; images
   don't depend on them, so `imagesKey` doesn't change.
6. **Page count:** `countFarmPages` (`apps/web/src/utils/reportSize.ts:10-24`) is unchanged: the
   section is one or two pages and doesn't move the large-report threshold in a meaningful way.

### API contract / data shape

N/A: web only; the worker message types above are internal.

### Signal tracing — excluded section

- **Emitter:** `ReportContext` from `territorialAnalysisParams.excludedFarms`.
- **Consumer:** the worker → `ReportDocument` → `ExcludedFarmsPage` and the cover's index.
- **State change:** N/A — rendering only, no state.
- **External record:** the PDF (and each PDF in the ZIP) the user downloads and hands over as
  evidence.

## Hazards (Step 2b)

- `utils/report/sections.tsx`: EUDR-2, 4, 5, 6, 7, 10 edit it (orchestration #192, "Conflictos en
  sections.tsx"); keep the change to a new component, one index entry and one anchor.
- `utils/report.tsx`: the comment "A farm is never left out" (`:116-117`) is about map pages; keep
  it accurate. The report spec "The report renders every text style it uses" applies to any new
  style (`openspec/specs/report-generation/spec.md:171`).
- `workers/reportPdf.worker.tsx` and `reportPdfProtocol.ts`: the ZIP job keeps only shared state
  and must not grow with the farms (spec "A large report's ZIP is built farm by farm",
  `report-generation/spec.md:270-272`); the excluded list is small and shared, so it goes in
  `start`.
- `context/ReportContext.tsx`: memoised selection and keyed promises (`:197-210`, `:223-256`); a key that
  misses the excluded farms would serve a stale PDF.
- `locales/{es,en}/reportGeneration.json`: parity test; new keys in their own `excludedFarms` block
  to limit conflicts with the other EUDR units.
- `utils/analysisExclusions.ts`: created by the previous change; only adds a function.

## Risks / Trade-offs

- [Rebase conflicts with the other report units] → Separate component and key block; whoever
  merges second rebases.
- [An excluded farm's producer is empty] → The cell shows "—", like other empty cells.

## Migration Plan

None.
