## Context

`FlowDataTable` (`apps/web/src/components/page/flow/FlowDataTable.tsx`) is the shared results table
of stage 1 (`ValidationResultsTable`) and stage 2 (`LayerResultsTable`), added in PR #208's first
iteration. Today:

- It virtualizes from 100 rows on with `useVirtualizer` over its own frame:
  `getScrollElement: () => scrollRef.current` and `initialRect: { width: 0, height: 600 }`
  (`FlowDataTable.tsx:102-110`).
- The frame is `FLOW_TABLE_FRAME` (`overflow: "auto"`, `flowTable.ts:7-12`), spread at
  `FlowDataTable.tsx:140-154`. The header is `position: "sticky", top: 0` (`:160`) and the footer
  `position: "sticky", bottom: 0` (`:257-260`), both relative to the frame.
- The frame gets its height from the section:
  - Stage 1: `maxHeight: RESULTS_SECTION_HEIGHT` with a flex column (`ValidationResultsTable.tsx:439-444`),
    and a tabpanel with `minHeight: 0, flex: "0 1 auto"` (`:471-475`).
  - Stage 2: the same `maxHeight` when the table shows (`LayerResultsSection.tsx:73-76`). The map view
    uses `RESULTS_SECTION_HEIGHT` as its height (`:84`).
- Only the `TableSortLabel` is clickable in a sortable header (`FlowDataTable.tsx:186-193`), and the
  funnel is an `IconButton` with `padding: 0.25` (`:198-206`).
- The column menu opens with a `MenuList` of two sort items (`ColumnFilterMenu.tsx:137-149`), wired to
  `sortBy` (`:103-106`) and the `onSortChange` prop (`:42`).

This change assumes `ux2-01` … `ux2-11` have landed:
- `StepFooter` sets `--monbo-step-footer-height` on the document root while it is mounted.
- `RESULTS_SECTION_HEIGHT` is computed with `STEP_FOOTER_HEIGHT`.
- The type-scale guard covers all of `src`, so every new `fontSize` must be one of the six sizes.

`APP_HEADER_HEIGHT` (64) lives in `components/page/flow/flowLayoutSizes.ts:3`.

## Goals / Non-Goals

**Goals:**
- Both results tables scroll with the page: no inner vertical scroller and no height cap.
- Their header stays visible under the app header while the page scrolls, from `md` up.
- Their footer row stays visible above the StepFooter.
- Lists of 5,000 farms still render fewer than 100 rows.
- The column menu filters only. Sorting happens from the header.
- Sort and filter targets are at least 24 × 24 px.

**Non-Goals:**
- A sticky header below `md`, the labels of `ux2-12b`, and the modal and upload tables (see the
  proposal).

## Decisions

### 1. Window virtualization

`FlowDataTable` uses `useWindowVirtualizer` from `@tanstack/react-virtual` (installed 3.14.26, which
declares it in `node_modules/@tanstack/react-virtual/dist/esm/index.d.ts:49`). The prescribed shape:

```ts
const bodyRef = useRef<HTMLTableSectionElement>(null);
const [scrollMargin, setScrollMargin] = useState(0);
// The body's distance from the document's top: rows are placed from there.
useLayoutEffect(() => {
  const measure = () => {
    const body = bodyRef.current;
    if (body) setScrollMargin(body.getBoundingClientRect().top + window.scrollY);
  };
  measure();
  window.addEventListener("resize", measure);
  return () => window.removeEventListener("resize", measure);
}, [shown.length]);

const virtualizer = useWindowVirtualizer({
  count: shown.length,
  estimateSize: () => ESTIMATED_ROW_HEIGHT,
  overscan: 8,
  enabled: virtualize,
  scrollMargin,
});
```

The spacer rows subtract the margin:
- `spaceAbove = items[0].start - scrollMargin`
- `spaceBelow = virtualizer.getTotalSize() - (items[last].end - scrollMargin)`

`ref={bodyRef}` goes on `TableBody`, and `measureElement` keeps measuring each row. `aria-rowcount`
and `aria-rowindex` stay as they are.

- *Rejected: keep `useVirtualizer` with the frame and only lift the cap.* A frame without a height
  shows every row. Virtualization would render all 5,000 rows, which breaks the requirement that
  only the rows in view render.
- *Rejected: `getScrollElement: () => document.scrollingElement`.* It would need the element-offset
  observers on the root element. That works in browsers but is not the library's documented path for
  the window, and `useWindowVirtualizer` already wires `observeWindowRect` and
  `observeWindowOffset`.

### 2. The frame stops being a scroller

A `position: sticky` element sticks to its nearest scroll container, and any `overflow` other than
`visible`/`clip` makes the frame one. `flowTable.ts` gets a new constant, so both tables share it and
a test can read it:

```ts
/** A results table's frame: the window scrolls it; from md up it clips instead of scrolling sideways. */
export const RESULTS_TABLE_FRAME = {
  ...FLOW_TABLE_FRAME,
  overflow: undefined,
  overflowX: { xs: "auto", md: "clip" },
  overflowY: "visible",
} as const;
```

`FlowDataTable` spreads `RESULTS_TABLE_FRAME` where it spreads `FLOW_TABLE_FRAME` today, and drops
`flex: "0 1 auto"` and `minHeight: 0`, which only served the inner scroll. `FLOW_TABLE_FRAME` itself
stays as it is: the upload list (`FarmRowsTable`) and the map frame still use it.

Below `md`, `overflow-x: auto` makes the frame a scroll container. The header then sticks inside a
frame that never scrolls vertically, so it scrolls with the page. This is accepted (see Risks).

- *Rejected: `overflow: clip` at every width.* On a 390 px phone the stage 2 table, with one column
  per layer, would lose its last columns with no way to reach them.
- *Rejected: a cloned, synced header.* It doubles the header's DOM and its ARIA, for phones only.

### 3. Sticky offsets

- The header: `sx={{ position: "sticky", top: APP_HEADER_HEIGHT, zIndex: 2, backgroundColor: FLOW_COLORS.white }}`.
  The flow header (stepper) scrolls away, and the fixed app header stays.
- The footer: `bottom: "var(--monbo-step-footer-height, 0px)"`. On a page without a StepFooter the
  fallback is `0px`, as today.

### 4. Sections lose their cap

- `ValidationResultsTable` renders its `FlowSection` without `sx`. The tabpanel loses
  `minHeight: 0, flex: "0 1 auto"` and keeps `role`/`aria-labelledby`. The import of
  `RESULTS_SECTION_HEIGHT` leaves the file.
- `LayerResultsSection` renders its `FlowSection` without an `sx` prop: the conditional at `:73-76`
  goes. The map frame (`:84`) keeps `height: { xs: "auto", md: RESULTS_SECTION_HEIGHT }`.

### 5. The column menu only filters

`ColumnFilterMenu` loses:
- the `MenuList` block (`:137-149`) and its `Divider`;
- `sortBy`;
- the `onSortChange` prop;
- the `MenuItem`, `MenuList`, `Divider` and `SortBy` imports, when they become unused.

`FlowDataTable` stops passing `onSortChange` to it. The Popover keeps
`paper: { "aria-label": name }`, and the funnel keeps `aria-haspopup="dialog"`, so the PR #208
round-1 finding (orphan `menuitem`s, a "menu" popup that is a dialog) can't come back: there is no
`menuitem` left. The keys `common:dataTable.sortAsc`, `sortDesc`, `sortAscNumber` and
`sortDescNumber` leave both locales.

### 6. Click targets

- `TableSortLabel` gets `sx={{ minHeight: 24 }}`.
- The funnel `IconButton` gets `sx={{ padding: 0.25, minWidth: 24, minHeight: 24 }}`.

Both are ≥ 24 × 24 px (WCAG 2.5.8). The header's band and padding are unchanged.

## Data shape / API contract / cross-stack wiring

N/A. The change is presentation only: no request, response, stored state or environment variable
changes.

## Signal tracing

N/A. No marker, label or state is emitted for another stage.

## Failure modes

- **`scrollMargin` goes stale when content above the table changes height** (tabs, a notice, the
  summary cards loading). Rows would render offset from where they should be. Mitigation: the effect
  re-measures when `shown.length` changes and on `resize`. The virtualizer also re-measures rows as
  they draw, and an offset of a few pixels only shifts which rows are in the overscan.
- **jsdom has no layout.** `getBoundingClientRect().top` is 0 and `window.innerHeight` is 768, so the
  tests see a margin of 0 and a viewport of 768 px.
- **Another ancestor becomes a scroller** (an `overflow: hidden` added to `FlowSection` or
  `FlowPage`). The header would stop sticking to the window. `FlowPage` uses `overflowX: "clip"` on
  purpose (`FlowPage.tsx:21-24`), and the frame constant is tested.

## Risks / Trade-offs

- [Below `md` the header doesn't stick] → The table still scrolls with the page, and a phone shows
  few rows at a time. Documented in the spec.
- [From `md` up, a stage 2 table wider than the page clips its last columns] → Cells already wrap
  (`overflowWrap: "anywhere"`, `flowTable.ts:31-38`), and `FlowPage` is `wide` on the results pages.
  The manual check (task 5.1) uses the widest country's layers.
- [Window virtualization re-renders on every page scroll, also outside the table] → The overscan of 8
  and the `Set`-based filter helpers from 55532e5 keep a render cheap.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/components/page/flow/FlowDataTable.tsx` | Virtualized rows only render in jsdom with a known viewport; a filter state recomputed per row made scroll stutter. | `FlowDataTable.tsx:108-109` (`initialRect` comment); PR #208 review r1, `dataTable.ts:91` finding (fixed in 55532e5). |
| `apps/web/src/components/page/flow/ColumnFilterMenu.tsx` | Menu semantics: orphan `menuitem`s and `aria-haspopup` "menu" over a dialog. | PR #208 review r1 `ColumnFilterMenu.tsx:138` finding; fixed in 55532e5; r2 confirmed. |
| `apps/web/src/components/page/flow/flowTable.ts` | Shared by the upload list, both results tables and the modals: changing `FLOW_TABLE_FRAME` would change all of them. | `git log`: 0744cb0, d0a975b, 07b912f; consumers `FarmRowsTable`, `LayerResultsSection.tsx:81`. A new constant is added instead. |
| `apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx` | The section's flex column was built for the inner scroll; tab switching keeps column filters in component state. | d2ce848; `ValidationResultsTable.tsx:439-475`. |
| `apps/web/src/components/page/territorialAnalysis/LayerResultsSection.tsx` | `RESULTS_SECTION_HEIGHT` also sizes the map view; the map got a fixed height below `md`. | Commit 44ad8c5; `LayerResultsSection.tsx:84`. |
| `apps/web/src/locales/{es,en}/common.json` | Translation parity and used-keys tests. | `src/locales/locales.test.ts`, `src/locales/usedKeys.test.ts`. |
| Test files (`FlowDataTable.test.tsx`, `LayerResultsSection.test.tsx`, `ValidationResultsTable.test.tsx`) | They pin today's frame scroll (`overflow: "auto"`) and the sort items. | `FlowDataTable.test.tsx:128-136`, `:197-206`, `:263-281`; `LayerResultsSection.test.tsx:58-64`; `ValidationResultsTable.test.tsx:384-390`. |
