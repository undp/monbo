## Why

The admin's usage page (`/admin/usage`) only shows every country together, and the
figures can't leave the page. Admins asked to look at one country at a time and to
download the raw usage events for their own analysis. Both need the API: the weekly
trend and the distinct sessions of a single country can't be derived from today's
response.

## What Changes

- `GET /admin/usage` takes an optional `country` (an ISO alpha-2 code or `unknown`).
  With it, the totals, the weekly blocks and the country rows count only that
  country's events.
- The `UsageReport` response gains `country` (the filter applied, or `null`) and
  `countries` (every country with events in the range, whatever the filter), so the
  page can offer the countries to choose from.
- New `GET /admin/usage/events?from&to&country`: the range's usage events, one per
  CSV row, with the same range rules and the same admin token. Events never carry
  farm data (spec `usage-tracking`), so the export doesn't either.
- `openapi.json` and `apps/web/src/api/schema.d.ts` are regenerated (`pnpm contracts`).

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `usage-dashboard`: `GET /admin/usage` gains the country filter and the list of
  countries; a new requirement covers the CSV export of the raw events.

## Non-goals

- No web changes (next changes of this batch: the page's selector, the CSV button and
  the PDF report).
- No multi-country filter: one country or all (decided with the user).
- No new event fields, no change to what is recorded, no change to the rollups.
- No export of the rollups or of the aggregates as CSV.

## Impact

- API: `app/modules/admin/usage.py`, `app/modules/usage/aggregate.py`, a new
  `app/modules/usage/export.py`, tests under `apps/api/tests/modules/admin/`.
- Contract: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts`. The web keeps
  compiling: the new response fields are additive and `getAdminUsage` keeps its
  arguments until the next change.
