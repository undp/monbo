## Why

Phones will be able to share the report's PDF from the download modal (change `share-report-pdf`). The usage page needs to count those shares apart from downloads, and `POST /events` accepts a closed list of event types that has no share. Today the aggregation also treats every browser event that is not `report_requested` as a download (`apps/api/app/modules/usage/aggregate.py:54-58`), so a new type added to the list without changing the aggregation would be counted as a download with format `None`.

## What Changes

- `POST /events` accepts a new browser event `report_shared` (outcome `ok` or `error`, `farms`, optional session and country, never a `format`). Contract change: `BrowserEventBody`, `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts` change together.
- The usage aggregates count `reports.shared` and `reports.shareErrors`. A share never counts as a download. `GET /admin/usage` gains two required fields in `reports`.
- `/admin/usage` and the usage PDF show the shares in the detail line of the "Reportes descargados" tile: "3 en un PDF · 2 en un ZIP · 4 compartidos". The tile's value, the donuts, the funnel, the outcomes chart and the weekly chart stay as they are.
- The raw events CSV (`GET /admin/usage/events`) needs no change: its `type` column carries `report_shared`.

## Non-goals

- Sending the event from the web: change `share-report-pdf` does that, with the button.
- A share tile, a share donut, a share line in the weekly chart or a share step in the funnel or the outcomes chart.
- Rate limiting `POST /events` or any other change to its security model.
- Bumping `ROLLUP_VERSION`: closed months summarized before this change can hold no share, so reading their missing counters as 0 is exact.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `usage-tracking`: the closed event list gains `report_shared`, with its emission rules.
- `usage-dashboard`: the aggregates count `shared` and `shareErrors`, and the page's tile and the usage PDF show the shares.

## Impact

- API: `apps/api/app/modules/usage/models.py`, `aggregate.py`, `router.py` (docstring), and their tests. `GET /admin/usage` response: `reports.shared` and `reports.shareErrors`, both required.
- Contracts: `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts` regenerated with `pnpm contracts`.
- Web admin: `AdminUsagePageContent.tsx`, `utils/report/usage/usageReportPdf.tsx`, `locales/{es,en}/admin.json`, and the `UsageReport` fixtures of four tests.
- No new dependency, no environment variable, no infrastructure.
