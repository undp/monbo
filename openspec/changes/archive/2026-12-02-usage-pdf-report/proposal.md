## Why

Admins need to share the usage figures outside the admin (with UNDP country offices,
in reports), and a screenshot of the page is not a document. A simple PDF of what the
page shows — for the range and country on screen — covers it.

## What Changes

- A "Download report (PDF)" button on `/admin/usage`, next to the CSV button.
- The PDF is built in the browser with `@react-pdf/renderer` (as the EUDR report is),
  from the figures already loaded, in the UI language. It holds a header (Monbo logo,
  title, country or "All countries", range, generation date), the totals, simple bar
  charts (funnel, outcomes by step, weekly sessions) with their numbers, the
  per-country table when all countries are shown, and the notes on sessions and
  sources.
- New strings in `admin.json`, both locales.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `usage-dashboard`: a new requirement for the usage PDF report.

## Non-goals

- No server-side PDF; the API is not touched.
- No reuse of the EUDR report's cover or pages; the EUDR report is unchanged, and so
  is its `Logo.png` (decided with the user on 2026-12-02).
- No donut charts in the PDF; the per-country shares appear as a column of the table.
- Downloading this PDF does not record a usage event (`report_downloaded` is the EUDR
  report's event).

## Impact

- Web only: new files under `apps/web/src/utils/report/usage/` (inside the PDF
  report's exemption from the type scale), `UsageDownloads.tsx`,
  `AdminUsagePageContent.tsx` (passes the loaded report), locales and tests.
- No new dependency: `@react-pdf/renderer` and `file-saver` are already in
  `apps/web/package.json`.
