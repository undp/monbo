## Why

On a 375 px phone the flow's results tables hide what matters. The validation table is 874 px wide in a 307 px frame, so "Cultivo" is cut and the status column, where the user acts, is off screen. The stage 2 table is 775 px wide, and its first result column starts at x = 446, so a person who drew one parcel sees only its ID and producer (measured on `dev`, 22 Dec 2026). Nothing tells them the table scrolls sideways. The user decided (22 Dec 2026) that on phones results are shown as cards.

## What Changes

- `FlowDataTable` gains a card mode: below 600 px, when the page passes `renderCard`, the same rows (same search, column filters and sort) render as a list of cards instead of a table. The window virtualization from 100 rows still applies. An optional `cardSummary` renders above the list.
- The validation results use it: one card per farm with its ID (opens the farm's detail, like a row click), producer, status with its action, and a line with type, crop, production and area. The tabs above keep filtering.
- Stage 2's results adopt the card mode in the next change (`mobile-layer-result-cards`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `results-data-table`: below 600 px a results table with a card renderer shows its rows as cards.
- `validation-results`: on a phone each farm is a card.

## Impact

- `apps/web/src/components/page/flow/FlowDataTable.tsx`, a new `components/page/flow/FlowResultCard.tsx`, `ValidationResultsTable.tsx`, locales and tests.
- Tables from 600 px up are unchanged.
- No API, contract or environment change.
