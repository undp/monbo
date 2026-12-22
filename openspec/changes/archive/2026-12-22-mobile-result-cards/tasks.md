## 1. Card mode in FlowDataTable

Globs: apps/web/src/components/page/flow/FlowDataTable.tsx, apps/web/src/components/page/flow/FlowDataTable.test.tsx, apps/web/src/components/page/flow/FlowResultCard.tsx, apps/web/src/components/page/flow/FlowResultCard.test.tsx

- [x] 1.1 Add `renderCard` and `cardSummary` props. Below `sm` with `renderCard`: render `cardSummary`, then a `ul` (`aria-label` as the table) of `li` per shown row, virtualized from more than `VIRTUALIZE_FROM` rows with the same virtualizer; the `empty` node when no row passes. Otherwise the table, unchanged.
- [x] 1.2 Create `FlowResultCard` (`title`, `subtitle`, `onOpen?`, `children`).
- [x] 1.3 Tests in `FlowDataTable.test.tsx` with `stubViewportWidth`:
  - fix tripwire, red before 1.1: at 375 px with `renderCard` and 5 rows, 5 list items in sorted order and no `table`. Mutant: `--find "isPhone && renderCard" --replace "false && renderCard"` (adjusted).
  - regression guard: at 1440 px with `renderCard`, a `table` and no list. Mutant: `--find "isPhone && renderCard" --replace "renderCard"`.
  - regression guard: at 375 px without `renderCard`, a `table`.
  - fix tripwire: at 375 px with 500 rows, fewer than 500 list items. Mutant: `--find "enabled: virtualize" --replace "enabled: false"` (the card list must use the same virtualizer flag).
  - fix tripwire: `cardSummary` renders before the first item. Mutant: remove `{cardSummary}` (`--find "{cardSummary}" --replace ""`).
- [x] 1.4 Test `FlowResultCard.test.tsx` (regression guard): with `onOpen`, the title is a button that calls it; without, plain text.

## 2. Validation cards

Globs: apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx

- [x] 2.1 Pass `renderCard` built from the columns' renders: title = `id` render with `onOpen` opening the detail; subtitle = producer; body = `status` render, then `type · cropType · production · area`.
- [x] 2.2 Tests in `ValidationResultsTable.test.tsx` at 375 px:
  - fix tripwire: a card for a ready farm shows its ID, producer, "Listo" and the type/crop line. Mutant: drop `renderCard` (`--find "renderCard={" --replace "data-x={"`).
  - regression guard: tapping the ID opens the detail modal. Mutant: `--find "onOpen={() => setDetail" --replace "onOpen={() => void 0 && setDetail"` (adjusted).
  - regression guard: on the overlap tab the card's status action opens the overlap review.
