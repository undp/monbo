## Why

The web's four search boxes use Fuse.js fuzzy matching at `threshold: 0.5` (`apps/web/src/hooks/useSearch.tsx:22`), which is loose enough that a precise query lists unrelated farms: searching `co-libre` on stage 1 also lists CO-MEDIA, and searching `F-001` also lists F-010 and F-100. On a farm ID, the field users search most, that reads as a wrong result. The screens also search different fields: only stage 1 searches the crop type (`ValidationResultsTable.tsx:59`), while stage 2 and the report search only ID and producer (`LayerResultsTable.tsx:57`, `FarmsList.tsx:51-53`, `ReportFarmList.tsx:34`).

## What Changes

- Every farm search (stage 1 results, stage 2 results table and cards, stage 2 map list, report farm list) finds **exact matches first**: query and values are compared lowercased, without accents and with collapsed whitespace; the query is split into words and a farm matches when every word appears in its ID, producer or crop type. Exact matches keep the list's own order.
- Only when no farm matches exactly does the search fall back to the current fuzzy search (Fuse, threshold 0.5, now ignoring accents), in its relevance order. No notice is shown for the fallback.
- The four screens search the same three fields: farm ID, producer and crop type, defined once.
- The column filter menus (`ColumnFilterMenu`) and the search placeholders are unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interface-style`: adds the requirement "Searches find exact matches first" (how every farm search matches, and the fields it searches).

## Impact

- Web only: `hooks/useSearch.tsx`, a new shared search helper in `utils/`, and the four callers. No API, contract, environment variable or dependency change (`fuse.js` stays).
- Users on every screen get fewer, exact results for IDs and names; typos still find similar farms.
