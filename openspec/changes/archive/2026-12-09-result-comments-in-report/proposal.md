## Why

The client wants the comment a user writes on a polygon's results (`add-result-comments`) to
appear in the report, labelled "Comentario", so the justification travels with the evidence. The
report is built in the browser, so the comment never needs to reach the server.

## What Changes

- A polygon's sheet in the PDF shows a "Comentario" card after its results by category, with the
  comment as written (line breaks kept). A polygon without a comment shows no card, so a report
  without comments is unchanged.
- Every PDF the report page renders carries it: the preview, the complete report, each PDF of the
  separated reports and of a large report's ZIP.
- Adding, editing or deleting the comment of a ticked polygon after the preview leaves the preview
  stale, like any other change of the report's content; a comment on an unticked polygon does not.
- The card is labelled "Comentario" / "Comment"; the comment text itself is never translated.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `category-report`: the farm sheet prints the polygon's comment.
- `report-generation`: the comments of the ticked polygons are part of what a rendered PDF depends
  on, so a changed comment leaves the preview stale and is never served from an earlier render.

## Impact

- Web only (`apps/web`). No API or contract change; the PDF is still rendered in the browser's
  worker.
- Files: `context/ReportContext.tsx`, `workers/reportPdfProtocol.ts`,
  `workers/reportPdf.worker.tsx`, `utils/report.tsx`, `utils/report/sections.tsx`, the
  `reportGeneration` locales (`es`, `en`), and their tests.
- EUDR acceptance (`src/utils/reportAcceptance.test.tsx`) is unchanged: its farms have no comment.
- Depends on `add-result-comments`.

## Non-goals

- The comment on the cover, the methodology pages or the map pages.
- The comment in the per-farm "Descargar GeoJSON" link printed on the sheet (see
  `result-comments-in-exports`).
- Showing comments in the report page's polygon list.
