## Why

Admins want to see the usage of one country at a time and to take the raw usage
events into their own tools. The API gains both in the previous change of this batch
(`usage-country-filter-and-events-api`); the usage page has to offer them.

## What Changes

- A country selector on `/admin/usage`, "All countries" by default, listing the
  countries with events in the range. Picking one reloads the page's figures for
  that country.
- With a country selected, the per-country donuts and the per-country table are
  hidden (they would show one country at 100 %).
- A "Download events (CSV)" button that saves the raw events of the range and the
  selected country.
- `api/adminUsage.ts` gains the `country` argument and the events download.
- New strings in `admin.json`, in both locales.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `usage-dashboard`: the "Admin usage page" requirement gains the country selector,
  the CSV button and the hiding of the per-country breakdown under a filter.

## Non-goals

- The PDF report (next change of this batch).
- Multi-country selection, or a country list taken from the registry.
- Any redesign of the tiles, charts or table beyond hiding the breakdown.
- Remembering the selected country across visits.

## Impact

- Web only: `apps/web/src/api/adminUsage.ts`, `apps/web/src/api/adminLayers.ts`
  (a blob variant of the shared request helper),
  `apps/web/src/components/page/admin/AdminUsagePageContent.tsx`, a new
  `UsageDownloads.tsx`, locales and tests.
- Depends on the API change of this batch; no contract change of its own.
