## Context

Change 11 of the variant B batch (order in `report-types-api-read`, design "Context").

**Today:**
- `ReportContext` reads `uploadFields` from `DataContext` (`apps/web/src/context/ReportContext.tsx:248-257`), puts it in the selection and its cache key (`:283-312`), and passes it to every worker call: the render (`:372`), the one-farm preview (`:406`) and the ZIP's start (`:456`, and the summary at `:460-467`).
- The worker protocol carries `uploadFields` on the render request and the ZIP start (`apps/web/src/workers/reportPdfProtocol.ts:35-36`, `:57-58`); the worker passes it on (`apps/web/src/workers/reportPdf.worker.tsx:89`, `:105`, `:154`, `:173`, `:197`, `:221`, `:271`).
- The report's `Document` and `SummaryDocument` set `title={t("reportGeneration:traceability:pdfTitle")}` (`apps/web/src/utils/report.tsx:111`, `:219`).
- `CoverPage` builds its row of data as `details` (`apps/web/src/utils/report/sections.tsx:189-232`).
- The EUDR acceptance test renders the report without the worker (`apps/web/src/utils/reportAcceptance.test.tsx`), so new optional props default to today's output.

## Goals / Non-Goals

**Goals:**
- Every PDF prints the farms' report's fields and names it.
- No change at all when the report is unknown.

**Non-Goals:**
- The file names of the PDFs and the ZIP.
- Regenerating the sample reports (manual, after release).

## Decisions

### D1. `ReportContext` resolves the name once

- `const { report: farmsReport, fields: uploadFields } = useFarmsReport();` replaces `uploadFields` from `DataContext`, so the rest of the file keeps its variable.
- `reportName: string | null` = `farmsReport ? farmsReport.name[locale === "en" ? "en" : "es"] : null`.
- `Selection` gains `reportName`; it joins the cache `key` next to `uploadFields`, since it changes the PDF.

### D2. One optional field through the worker

`reportName: string | null` is added next to `uploadFields` on the render request and the ZIP's `start` command, with a comment. The worker passes it wherever it passes `uploadFields`, and to `SummaryDocument`.

### D3. The report prints it

- `Report` and `SummaryDocument` take `reportName?: string | null`.
- Their title is `reportName ? `${title} — ${reportName}` : title`, with `title` the translated `pdfTitle`. Write it once as a helper `pdfTitle(t, reportName)` in `report.tsx`, used by both documents.
- `CoverPage` takes `reportName` and puts `[t("reportGeneration:traceability:reportType"), reportName]` first in `details`. The existing `.filter(([, value]) => !!value)` drops it when `null`.
- New keys `reportGeneration.traceability.reportType`: es «Tipo de informe», en "Report type".

- *Rejected:* a subtitle under the cover's title. The row of data already lists what the analysis was run with, and a subtitle would need a new style and fit checks on the cover.

## Data shape, API contract, cross-stack wiring

- **Data shape:** the worker messages gain `reportName` (in-browser only).
- **API contract:** none. The PDF is built in the browser (CLAUDE.md).

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/context/ReportContext.tsx` | Leaving `reportName` out of the cache key would serve a pre-rendered PDF with the old name after the farms change report. | `ReportContext.tsx:283-295` (the key lists everything the PDF prints) |
| `apps/web/src/context/ReportContext.tsx` | `resultComments` must keep going only into the PDF; nothing here sends a request. | CLAUDE.md, invariants |
| `apps/web/src/workers/reportPdfProtocol.ts`, `apps/web/src/workers/reportPdf.worker.tsx` | Forgetting the ZIP path prints the name in the preview but not in the ZIP's PDFs. | `reportPdf.worker.tsx:197`, `:221`, `:271` |
| `apps/web/src/utils/report.tsx` | A required prop would change the acceptance test's output or break its call. It is optional and `null` by default. | `reportAcceptance.test.tsx` |
| `apps/web/src/utils/report/sections.tsx` | A long report name could overflow the cover's row. Names are at most 100 characters (change 1); the row already wraps an association list. | `sections.tsx:189-232` |
| `apps/web/src/locales/es/reportGeneration.json`, `apps/web/src/locales/en/reportGeneration.json` | A key in one locale only fails `locales.test.ts`. | CLAUDE.md |

## Risks / Trade-offs

- [The sample reports on the start page show the old cover until regenerated] → Listed as a manual step for the release.

## Migration Plan

None.

## Signal tracing

N/A: the name is passed explicitly through the worker protocol.
