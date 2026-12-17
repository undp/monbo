## Why

A report of many polygons opens straight into the first farm sheet: nothing tells the reader how
many polygons were analysed, how many have findings, or how much production the report covers,
without paging through every sheet. The 10 Dec 2026 design review asked for a summary page
right after the cover, and for the coverage notice to be said once for the whole report
(PDF1 and the summary half of PDF5).

## What Changes

- A report of **two or more** polygons gets a **summary page** (page 2, after the cover):
  - how many polygons were analysed, and how many are **with findings** (at least one category
    with findings), **without findings** (every category without findings) and **without data
    or not assessable** (no category with findings and at least one "Sin dato" / "No
    evaluable"), with a one-line definition of each;
  - the **total production per unit**, never converted between units ("12.400 kg · 3 t"), and
    how many polygons have no declared production;
  - the coverage notice once for the report: per temporal category and coverage end, the
    layers and how many polygons produced after it; and the layers whose coverage the source
    doesn't report;
  - a table with **one row per polygon**: ID, producer, production, and its result in each
    category (the label its sheet's category card shows).
- A report of one polygon has no summary page, nor has each PDF inside a ZIP.
- Every ZIP of one PDF per polygon (the separated download and the large report's ZIP) gets a
  `00-resumen.pdf` (`00-summary.pdf` in English) with the summary page, when it has two or more
  polygons.
- The summary is computed by one pure function, shared by the PDF, the separated ZIP and the
  large report's ZIP (whose worker receives it with the job's start). The farm sheet's
  category chip uses the same per-category rule, so the summary and the sheets never disagree.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `category-report`: a new requirement for the summary page; the per-farm PDFs of a ZIP and
  the summary file.
- `report-generation`: the large report's ZIP carries the summary file.

## Impact

- New `apps/web/src/utils/reportSummary.ts` (pure, no `@react-pdf`), with its tests.
- `apps/web/src/utils/report/sections.tsx` (`SummaryPage`, shared category label),
  `apps/web/src/utils/report/styles.ts`, `apps/web/src/utils/report.tsx` (`ReportDocument`,
  new `SummaryDocument`).
- `apps/web/src/workers/reportPdf.worker.tsx` and `reportPdfProtocol.ts` (summary in both
  ZIPs; the large job's `start` carries it), `apps/web/src/context/ReportContext.tsx`.
- `apps/web/src/locales/{es,en}/reportGeneration.json`.
- Tests: `reportSummary.test.ts`, `report.test.tsx`, `reportAcceptance.test.tsx` (new summary
  case; existing cases unchanged), `workers/reportPdf.worker.test.tsx`,
  `context/ReportContext.test.tsx`.
- No API, contract or dependency change. Comments stay in the browser (the summary doesn't
  print them).
