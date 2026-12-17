## Why

The UX audit of 2026-11-29 (item MB-30) found that the stage 1 results table "mide 424 px y atrapa
la rueda del mouse": both results tables scroll inside their own frame, capped at
`RESULTS_SECTION_HEIGHT`, so the wheel scrolls the table and not the page. The same audit's review
of PR #208 (decision 6) asked to drop the "Ordenar" items of the column menu, since the header
already sorts, and MB-55 found the sortable headers' click targets about 16 px tall. This change makes
the shared `FlowDataTable` scroll with the page in both stages.

## What Changes

- `FlowDataTable` virtualizes against the window (`useWindowVirtualizer`) instead of its frame. The
  frame no longer scrolls vertically and has no height cap; the header sticks under the fixed app
  header (`top: APP_HEADER_HEIGHT`) and the footer row sticks above the StepFooter
  (`bottom: var(--monbo-step-footer-height, 0px)`).
- From the `md` breakpoint up the frame clips horizontally instead of scrolling (`overflow-x: clip`),
  so the window is the sticky header's scroller; below `md` it keeps a horizontal scroll and the header
  scrolls with the table (the same as phones today, without the inner vertical scroll).
- The stage 1 results section and the stage 2 table section drop `maxHeight: RESULTS_SECTION_HEIGHT`.
  The stage 2 map view keeps its height.
- The column menu (`ColumnFilterMenu`) loses its sort items. Sorting stays on the header's name. The
  funnel keeps `aria-haspopup="dialog"`.
- The sort label and the funnel button get a click target of at least 24 × 24 px.
- The four sort texts leave both locales' `common.json`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `results-data-table`: the table scrolls with the page, not inside its frame, and the column menu no
  longer sorts.

## Non-goals

- The labels and counts around the tables (MB-31 "1 de 10", MB-42 total row label, MB-43 the
  "Cómo leer cada capa" link, MB-54 the search's name): `ux2-12b-results-table-labels`.
- Exporting the filtered rows, and the order of the Estado filter's kinds (left as it is).
- The modal tables (`reusable/Table`), the upload list (`FarmRowsTable`) and the report's farm list,
  which keep their own scrolling.
- A sticky header on phones: below `md` the table scrolls sideways, which needs its own scroller.

## Impact

- Web only: `components/page/flow/FlowDataTable.tsx`, `ColumnFilterMenu.tsx`, `flowTable.ts`,
  `polygonsValidation/ValidationResultsTable.tsx`, `territorialAnalysis/LayerResultsSection.tsx`, their
  tests, and `locales/{es,en}/common.json`.
- No API, contract, dependency or environment change: `@tanstack/react-virtual` 3.14.26 already
  exports `useWindowVirtualizer`.
