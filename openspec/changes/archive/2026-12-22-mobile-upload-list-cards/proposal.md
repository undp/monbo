## Why

On a phone the upload list is the only farm list of the flow that is still a table. Below 600 px it
hides the crop and the production columns (`apps/web/src/components/page/uploadData/FarmRowsTable.tsx:58-59`,
used at `:143-144` and `:220-223`), and a row's problems are only in a tooltip that opens on hover,
keyboard focus or, on a touch screen, a long press (MUI's default), not on a tap
(`FarmRowsTable.tsx:183-212`). The validation and stage 2 results already show cards on phones (`mobile-result-cards`,
`mobile-layer-result-cards`). The user reversed the decision recorded in `mobile-result-cards`
(its `design.md`, line 18: "The upload page's list (`FarmRowsTable`) stays a table") on
22 Dec 2026: the listed farms are cards on phones too.

## What Changes

- Below 600 px, each block of the upload list (`SourceBlock`) shows its farms as a list of cards
  instead of a table, one card per farm in the same order: the ID as the title (with the problem
  icon), the producer, the type and the coloured state, the row's problems as visible text, a
  detail line with crop and production when they exist, and the edit (drawn farms only) and delete
  buttons with the same accessible names as the table's.
- A card keeps the row's look: the warning or error tint when the farm has problems of its own,
  and the muted text when it is excluded.
- The list keeps scrolling inside its block, and from 100 farms on only the cards in view are in
  the page, as the table does.
- `FlowResultCard` gains an actions slot and a style override, so the upload card reuses it.
- From 600 px up the table is unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: below 600 px the upload list's farms are cards, with their problems shown as text.

## Impact

- `apps/web/src/components/page/uploadData/FarmRowsTable.tsx`, a new
  `components/page/uploadData/FarmRowCard.tsx`, `components/page/flow/FlowResultCard.tsx`, and
  their tests (`FarmRowsTable.test.tsx`, `FlowResultCard.test.tsx`, `FarmsUploadStep.test.tsx`).
- No new user-facing string: the card reuses the table's keys (`common:farmsUpload:table:*`).
- No API, contract, environment or infrastructure change. Tables from 600 px up are unchanged.

## Non-goals

- No change to the upload table from 600 px up (tablet and desktop).
- No change to the validation or stage 2 result cards beyond the optional props added to
  `FlowResultCard` (their rendering without those props stays the same).
- No sort, filter or search on the upload list (it has none today).
- No change to what the problems say, to `rowMark`/`rowState`, or to the delete and edit flows.
- The archived `mobile-result-cards` artifacts are not edited; this change records that it
  replaces their decision.
