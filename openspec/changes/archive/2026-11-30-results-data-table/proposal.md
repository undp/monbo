## Why

The design review of 2026-11-27 (items 2 and 3) asked that the results tables behave like a
spreadsheet: every row reachable however long the list (an Excel can bring thousands of farms),
each column sortable and filterable from its header the way Excel does it, and the table as wide
as the screen. Today both results tables render every row at once with the generic `Table`, sort
by a few columns only, filter only through the page's search, and stop at the stepper's 1,180 px.

This change builds the shared table once and moves the stage 2 results table onto it. The stage 1
table, its tabs and its cards follow in `validation-results-tabs`, which builds on this one.

## What Changes

- **New shared results table** (`FlowDataTable`), in the flow's table look:
  - only the rows in view are in the page from 100 rows on, each row measured once drawn, with
    the full row count announced to screen readers;
  - a sticky header (with an optional category row above it) and an optional sticky footer row;
  - per-column sort from the header, as today;
  - an **Excel-like column menu** on the columns that filter: sort A→Z / Z→A (or smallest to
    largest for numbers), a search box, "(Seleccionar todo)", a checklist of the column's distinct
    values with how many rows have each, "Limpiar" and "Aplicar";
  - **cascading lists**: a column's menu lists the values of the rows that pass the other
    columns' filters;
  - a filled funnel on the header of a column whose filter hides rows;
  - when no row passes, the header stays (so filters can be cleared) over an empty-state row.
- **Stage 2 results table on it** (`LayerResultsTable`): ID and Productor filter by value; each
  layer column filters by result class (the category's `ok` and `flagged` labels and "Sin dato"),
  not by percentage. The per-layer `ok` counters' footer row hides while a column filter is
  active, as it already does while the search is.
- **Full width:** `FlowPage` gets a `wide` option, and the stage 2 results page uses it, so the
  table (and the page head above it) can use the screen's width.
- Column filters live in the page's component state, not in the URL. The downloads keep exporting
  every result, as they do with the search today.

## Non-goals

- The stage 1 results table, its tabs, its summary cards and its origin column
  (`validation-results-tabs`).
- Exporting only the filtered rows.
- Filtering a layer column by exact percentage, or filtering the production and area columns
  (they sort only).
- Keeping column filters in the URL or across a page reload.
- The report page's polygon list (already virtualized), the modals' tables (they keep the generic
  `Table`), the upload list.
- The stage 2 map view.

## Capabilities

### New Capabilities

- `results-data-table`: the shared results table — virtualization, sticky header and footer,
  sort, the Excel-like column menu, cascading filters, the active-filter mark, empty state.

### Modified Capabilities

- `territorial-analysis`: "Results table grouped by category" (column filters, virtualization,
  footer hidden while filtering) and "The results page follows the flow's layout" (full width, the
  next-stage bar).

## Impact

- Web only: new `components/page/flow/FlowDataTable.tsx`, `components/page/flow/ColumnFilterMenu.tsx`
  and `utils/dataTable.ts`; `components/page/flow/FlowPage.tsx`;
  `components/page/territorialAnalysis/LayerResultsTable.tsx` and `LayerResultsSection.tsx`;
  `app/[locale]/territorial-analysis/page.tsx`; their tests.
- New i18n keys under `common:dataTable` (es and en).
- No new dependency: `@tanstack/react-virtual` is already used (`FarmRowsTable`,
  `ReportFarmList`). No API or contract change.
