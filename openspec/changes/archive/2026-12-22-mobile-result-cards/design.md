## Context

All paths below are under `apps/web/src/`.

- `components/page/flow/FlowDataTable.tsx:49-64` takes `rows`, `rowKey`, `columns`, `headerGroups`, `footer`, sort and filter state owned by the page, `onRowClick`, `empty` and `aria-label`. It filters and sorts the rows itself (from `FlowDataTable.tsx:73`), virtualizes with `useWindowVirtualizer` from more than `VIRTUALIZE_FROM` (100) rows (`FlowDataTable.tsx:100-110`), renders the `Table` (`FlowDataTable.tsx:169`) with clickable rows (`FlowDataTable.tsx:262-263`) and a sticky footer (`FlowDataTable.tsx:278`).
- Its users are `components/page/polygonsValidation/ValidationResultsTable.tsx:491-502` and `components/page/territorialAnalysis/LayerResultsTable.tsx:370-375`.
- The validation columns are built at `ValidationResultsTable.tsx:269-417`: `id`, `producer`, `cropType`, `production`, `area` (with the estimated-area tooltip for points), `type` and `status`, whose cell is `StatusCell` (`ValidationResultsTable.tsx:119`) with its action (overlap review, geometry review, or undo of a manual validation). A row click opens `PolygonDetailModal` (`ValidationResultsTable.tsx:499`).
- `FarmsUploadStep.tsx:185` is the existing phone check: `useMediaQuery(theme.breakpoints.down("sm"))`.

## Goals / Non-Goals

**Goals:**
- One card mode in `FlowDataTable`, so both results pages share filtering, sorting, virtualization and the empty state.
- On a phone, every validated farm shows its status and its action without horizontal scroll.

**Non-Goals:**
- No column menus on cards: the column filters set before stay applied, but cards offer no way to change them (the validation tabs and the stage 2 chips are the phone's filters).
- The upload page's list (`FarmRowsTable`) stays a table (user's decision, 22 Dec 2026).
- No change from 600 px up.

## Decisions

1. **`renderCard?: (row: T) => React.ReactNode` and `cardSummary?: React.ReactNode` on `FlowDataTable`.** Below `sm` and with `renderCard`, it renders `cardSummary` and then a `ul` named by `aria-label` with one `li` per shown row (`rowKey`), each `li` measured by the same virtualizer (`measureElement`) with the same spacer logic. Alternative rejected: deriving cards from `columns` (label/value pairs). Stage 2 needs its layers grouped by category and the validation card a status line; a generic label/value list would print seven or more lines per farm.
2. **A shared `components/page/flow/FlowResultCard.tsx`**: a bordered white card (the flow's `line` border, 12 px radius) with a header (`title` as a `ButtonBase` when `onOpen` is given, else text; `subtitle` beside it) and `children`. The validation and stage 2 cards both use it.
3. **The validation card is built from its columns' renders.** `renderCard` in `ValidationResultsTable` uses the `id` render inside the title button (`onOpen` opens the detail), `producer` as subtitle, the `status` render (with its action), and one line joining `type`, `cropType`, `production` and `area` renders with " · ". No new strings.
4. **`useMediaQuery` inside `FlowDataTable`.** Its pages render on the client behind `RuntimeConfigGate`, so no server mismatch.

API contract: N/A, web only. Data shape: N/A. Cross-stack wiring: N/A.

## Risks / Trade-offs

- [Filters set at desktop width stay applied on a phone with no visible control] → Rare (a resized window); the existing "no results" empty message and the tab counts still tell the truth.
- [Cards are taller than rows, so virtualization measures more] → The virtualizer measures each element once drawn (`FlowDataTable.tsx:46-47`, `ESTIMATED_ROW_HEIGHT`); a card estimate of 140 px keeps the first window close.
- [A card's action buttons inside a clickable area] → Only the title is the open button; the card itself is not clickable, so status actions never also open the detail.

## Hazards (Step 2b)

- `components/page/flow/FlowDataTable.tsx`: virtualization (spec `results-data-table`, "Results tables render only the rows in view") and the opaque sticky footer (#280, AT1); card mode must not run the table's sticky header/footer code.
- `components/page/flow/FlowResultCard.tsx`: new file, no known hazard.
- `components/page/polygonsValidation/ValidationResultsTable.tsx`: the tab in the URL and tab counts not narrowed by search (#280, spec `validation-results`); the undo action posts a snackbar (`ValidationResultsTable.tsx:364-374`). Cards reuse the same renders, so both stay.
- Tests: `FlowDataTable.test.tsx`, `ValidationResultsTable.test.tsx`, new `FlowResultCard.test.tsx`; `stubViewportWidth` comes from `src/test/viewport.ts` (change `mobile-header-language-in-menu`).

## Signal tracing

N/A: the change introduces no signal between stages.
