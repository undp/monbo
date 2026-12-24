## Why

The user asked that usage events record which report type was used, so the admin can see how much each report is used. Today an event carries the session, the country, the module and counts only, under a closed schema (`extra="forbid"`).

## What Changes

- `UsageEvent` and `POST /events`'s body gain an optional `report`, a report id checked against the id pattern.
- A successful upload's event carries the `report` the farms were validated for (`eudr` without one), noted by `POST /farms/parse`.
- The browser's `report_requested` and `report_downloaded` events carry the loaded farms' report id when the web knows it.
- The raw events CSV gains a last column `report`.
- No dashboard aggregation by report in this change: the CSV is enough for the demo.
- Contract change: `pnpm contracts` regenerates `openapi.json` and `schema.d.ts`.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `usage-tracking`: events carry the report type's id.
- `usage-dashboard`: the raw events CSV has a `report` column.

## Impact

- API: `app/modules/usage/models.py`, `app/modules/usage/export.py`, `app/modules/farms/router.py`, `openapi.json`.
- Web: `src/api/schema.d.ts` (generated), `src/hooks/useReportPreviewRequest.ts`, `src/hooks/useReportDownload.tsx`.
- **Rollback:** an older release skips event lines that have `report` (its `UsageEvent` forbids extra fields, and `read_events` skips invalid lines), so the dashboards of the rolled-back release don't count the events recorded with a report. The lines stay on disk, and a release with this change counts them again.
