## Context

- **Both results tables use the generic `Table`** (`apps/web/src/components/reusable/Table.tsx:255-385`):
  every row is in the page, the whole `TableHead` is sticky (`:279-286`), the footer is a sticky
  `TableFooter` (`:358-361`), a sortable header is a `TableSortLabel` that calls `sortBy(attr)`
  (`:322-329`), and a `chip` column wraps its value in a `Chip` with `fontWeight: 500`,
  `textTransform: "uppercase"`, `fontSize: 12`, `minWidth: 55` before the cell's `chipStyle`
  (`:64-76`, `:119-120`). The modals keep using it (`FarmOverlapsModal.tsx:182`, among others).
- **Sorting** is `useSortedTable` (`hooks/useSortedTable.tsx:4-17`): asc → desc → none on each
  press of the same header.
- **Stage 2's table** is `LayerResultsTable` (`components/page/territorialAnalysis/LayerResultsTable.tsx`):
  - it searches `farmsData` by ID and producer with `useSearch` and the URL's `search` (`:136-145`);
  - it sorts numeric IDs as numbers, producers without diacritics, and each layer column by its
    finding ratio (`:164-195`);
  - its footer row holds one `NoObservationsCounterChip` per layer and is dropped while a search
    is active (`:197-219`, `:198`);
  - its headers are ID, Productor and one `map_<id>` chip column per layer (`:221-249`), grouped
    under a category header row (`:251-281`);
  - each layer cell is classified with `classifyResult` (`:95-98`; `utils/layerResults.ts:60-72`
    returns `"unknown"` for a null value or a missing rule) and drawn as a pill with
    `RESULT_CHIP_SX` (`:53-69`) and `FLOW_RESULT_PILL` (`flow/flowTable.ts:50-54`).
- **The section owns the scroll frame.** `LayerResultsSection` caps the section at
  `RESULTS_SECTION_HEIGHT` (`LayerResultsSection.tsx:74-76`) and wraps the table in a frame
  (`data-testid="results-frame"`) that is the only scroller, by forcing the `TableContainer` to
  `overflow: visible` (`:90-108`); `LayerResultsSection.test.tsx:58-66` pins that.
- **Virtualization already exists twice:** `FarmRowsTable` (`components/page/uploadData/FarmRowsTable.tsx`)
  turns on `@tanstack/react-virtual` above `VIRTUALIZE_FROM = 100` rows (`:63`, `:90-100`), measures
  each row (`:155`), pads with spacer rows (`:107-116`), sets `aria-rowcount`/`aria-rowindex`
  (`:125-129`, `:156`) and passes `initialRect` so jsdom renders rows (`:99`). Its test spies
  `clientHeight` to prove only the rows in view render.
- **Width.** `FlowPage` caps its content at `FLOW_CONTENT_MAX_WIDTH` = 1180 px
  (`flow/FlowPage.tsx:23-30`, `flow/flowStyles.ts:60`), the stepper's width
  (`flow/FlowHeader.tsx:44`). The stage 2 results page renders `FlowPage` with the head, the
  summary cards, the section and the footer (`app/[locale]/territorial-analysis/page.tsx:37-49`).
- **Settled by the user** (planning notes, 2026-11-27): Excel-like menu (sort A→Z / Z→A, search,
  "(Seleccionar todo)", checklist with counts, Limpiar / Aplicar), filled funnel when active,
  cascading lists, state in component state (not the URL), downloads unfiltered, layer columns by
  result class, ID and Productor by value, footer hidden while filtering, full width and
  virtualization on both results tables.

## Goals / Non-Goals

**Goals:**
- One table component that both results tables use, with virtualization, sort and Excel-like
  filters.
- The stage 2 table on it, with filters on ID, Productor and each layer.
- The stage 2 results page at the screen's width.

**Non-Goals:**
- The stage 1 table (`validation-results-tabs`), filtered exports, URL-kept filters, the modals'
  tables, the map view.

## Decisions

1. **A new `FlowDataTable`, not a virtualized `Table`.** `components/page/flow/FlowDataTable.tsx`,
   generic over the row type `T`:

   ```ts
   export interface FlowColumn<T> {
     attr: string;
     header: React.ReactNode;
     /** Plain text of the header, for the filter button's name. */
     headerText: string;
     render: (row: T) => React.ReactNode;
     /** Sortable when set. */
     sortValue?: (row: T) => string | number | null;
     /** The sort items' wording in the menu. Default "text". */
     sortKind?: "text" | "number";
     /** Filterable when set: the value's key, its label, and the order of the keys. */
     filter?: {
       value: (row: T) => string;
       label?: (key: string) => string;
       order?: (a: string, b: string) => number;
     };
     headerSx?: SxProps<Theme>;
     cellSx?: SxProps<Theme>;
   }

   interface FlowDataTableProps<T> {
     rows: T[];                 // what the page lists (after its search and tab)
     rowKey: (row: T) => string;
     columns: FlowColumn<T>[];
     headerGroups?: HeaderGroup[];             // type from reusable/Table
     footer?: Record<string, React.ReactNode>; // a sticky last row, only when given
     sort: SortBy | null;                      // type from reusable/Table
     onSortChange: (sort: SortBy | null) => void;
     filters: ColumnFilters;
     onFiltersChange: (filters: ColumnFilters) => void;
     onRowClick?: (row: T) => void;
     empty: React.ReactNode;                   // when no row passes
     "aria-label": string;
   }
   ```

   It filters (`applyColumnFilters`), sorts (`sortRows`) and renders. Its root is the scroll
   frame: `Box` with `data-testid="results-frame"`, `FLOW_TABLE_FRAME`, `FLOW_TABLE_SX`,
   `flex: "0 1 auto"`, `minHeight: 0`, holding a MUI `Table` with **no** `TableContainer` (the
   frame is the only scroller, as `LayerResultsSection.tsx:90-108` arranged by hand).
   - The whole `TableHead` is sticky: `position: "sticky", top: 0`, `zIndex: 2`, white
     background. With `headerGroups` it renders the group row first, its `th` with
     `borderBottom: 0`, `paddingBottom: 0.5` (today's `LayerResultsSection.tsx:106`).
   - A header cell shows the column's `header`; a sortable one wraps it in `TableSortLabel`
     (`active`, `direction`, `onClick={() => onSortChange(cycleSort(sort, attr))}`). A filterable
     one adds, after it, a small `IconButton` (`size="small"`) that opens `ColumnFilterMenu`:
     `FilterAltOutlinedIcon` normally, `FilterAltIcon` (filled, `FLOW_COLORS.blue`) when the
     column's filter is active; its `aria-label` is
     `t(active ? "common:dataTable.filterColumnActive" : "common:dataTable.filterColumn", { column: headerText })`,
     with `aria-haspopup="true"` and `aria-expanded`.
   - Rows: from `> VIRTUALIZE_FROM` rows (`VIRTUALIZE_FROM = 100`) it virtualizes exactly as
     `FarmRowsTable` does: `useVirtualizer` with `estimateSize: () => 57`, `overscan: 8`,
     `initialRect: { width: 0, height: 600 }`, `measureElement` on each row, spacer rows
     (`colSpan={columns.length}`), `aria-rowcount` = header rows + rows (+1 with a footer) and
     `aria-rowindex` on every header, body and footer row. The literal the tests mutate is
     `const virtualize = shown.length > VIRTUALIZE_FROM;`.
   - A row with `onRowClick` gets `hover`, `cursor: "pointer"` and
     `onClick={onRowClick ? () => onRowClick(row) : undefined}`.
   - `footer`, when given, is a sticky `TableFooter` (`position: "sticky", bottom: 0`, background
     `rgba(255, 255, 255, 0.7)`, cells without border) with one cell per column (`footer[attr]`).
   - No row passes: the head stays, and the body is one row with one cell
     `colSpan={columns.length}` holding `empty`, so the funnels stay reachable.
   - Rejected: virtualizing `reusable/Table`. Its folded rows and `rowSpan` cells (used by the
     modals) don't virtualize row by row, and it has a dozen props the results tables don't use.
   - Rejected: a data-grid dependency (MUI X, AG Grid). A new, heavy dependency for two tables,
     with its own look to override back into the flow's.
2. **Filters are exclusions, kept by the page.** `utils/dataTable.ts` (pure, unit-tested):
   - `type ColumnFilters = Record<string, string[]>` — per column, the value keys it **hides**.
     A value that shows up later (a new farm, a farm that moves between tabs in
     `validation-results-tabs`) is visible by default, and a filter set on one tab hides nothing
     on a tab whose rows don't have those values. An Excel "keep only these" list would hide them.
   - `applyColumnFilters(rows, columns, filters, except?)`: rows whose value is in no active
     column's hidden list, skipping the column `except` (`column.attr !== except`). The menu calls
     it with `except = attr` for the cascading list.
   - `distinctValues(rows, column)`: `{ key, label, count }[]` of the column's values, ordered with
     `column.filter.order`, else by label with `localeCompare(…, { numeric: true, sensitivity: "base" })`;
     an empty key is labelled `t("common:dataTable.blank")` by the menu.
   - `isColumnFilterActive(rows, column, filters)`: the column hides at least one of `rows`. So a
     filter carried over from another tab doesn't light the funnel where it hides nothing.
     `hasActiveFilters(rows, columns, filters)` is "any column active"; the page calls it.
   - `nextHidden(previous, listed, kept)`: the column's new hidden list after "Aplicar":
     the previously hidden keys that the menu didn't list, plus every listed key not kept.
   - `sortRows(rows, columns, sort)`: lodash `orderBy` on the column's `sortValue`, the rows'
     order kept when `sort` is null.
   - `cycleSort(sort, attr)`: today's `useSortedTable` cycle (asc → desc → none; another column
     starts at asc), as a pure function.

   The page holds `useState<ColumnFilters>({})` and `useState<SortBy | null>(null)`. State in the
   component, not in the URL: the user settled it; it lasts while the page is open and resets on
   leaving it. `useSortedTable` stays for stage 1 until `validation-results-tabs` removes it.
3. **The column menu** is `components/page/flow/ColumnFilterMenu.tsx`, a MUI `Popover` anchored to
   the funnel, `aria-label` of the popover's paper = the funnel's name. It is mounted only while
   open, and computes its list on open:
   `distinctValues(applyColumnFilters(rows, columns, filters, attr), column)`.
   From top to bottom:
   - when the column is sortable, two `MenuItem`s: `common:dataTable.sortAsc` / `sortDesc`
     ("Ordenar de A a Z" / "de Z a A"), or `sortAscNumber` / `sortDescNumber` for
     `sortKind: "number"`; each calls `onSortChange({ attr, order })` and closes;
   - a `Divider`, then a small `TextField` (`common:dataTable.search`, autofocus) that narrows the
     list by label, ignoring case and diacritics (`removeDiacritics`, `utils/strings.ts:13`);
   - "(Seleccionar todo)" (`common:dataTable.selectAll`): a checkbox over the values the search
     lists, checked / indeterminate / unchecked;
   - the values the search lists, each a checkbox labelled `label (count)`, at most
     `MAX_LISTED_VALUES = 200`; past that, `common:dataTable.tooMany` ("Se muestran 200 de
     {{total}}: busca para encontrar el resto.");
   - "Limpiar" (`common:dataTable.clear`: drops the column's key from `filters`, closes) and
     "Aplicar" (`common:dataTable.apply`, contained:
     `onFiltersChange({ ...filters, [attr]: nextHidden(...) })`, dropping the key when the list
     is empty, then closes). "Aplicar" is `disabled={keptCount === 0}`: Excel doesn't let a
     filter hide every value either.

   The draft (which values are ticked) is the menu's local state, seeded from `filters` on open:
   a value is ticked unless it is hidden. With a search, "Aplicar" keeps only the ticked values
   the search lists (Excel's behaviour), so `kept` = listed and ticked; `listed` = every value of
   the cascading list.
   - Rejected: virtualizing the checklist. A cap with a hint is enough for an ID column of
     thousands of farms, and the search finds the rest.
4. **Stage 2 on `FlowDataTable`.** `LayerResultsTable` keeps its data sources, search, groups and
   counters, and builds columns:
   - **ID:** renders `FLOW_TABLE_ID`; `sortValue` = the number when every listed ID is numeric,
     else the ID (today's rule, `:167`); filter by the ID.
   - **Productor:** `sortValue` = `removeDiacritics(producer).toLowerCase()`; filter by the
     producer.
   - **One per layer (`map_<id>`)**: renders a `Chip` with
     `sx={{ minWidth: 55, ...RESULT_CHIP_SX, ...FLOW_RESULT_PILL[resultClass] }}` and today's
     label (check icon + text for `ok`), so the pill keeps its look without the generic table's
     `ChipCell`; `sortValue` = the finding ratio or `null` (today's `:178-183`),
     `sortKind: "number"`; filter `value` = the `ResultClass`, `label` = the category's
     `resultLabels.ok` / `.flagged` in the UI language (`localizedText`), or
     `t("territorialAnalysis:noDataShortText")` for `unknown` and for a layer without category;
     `order` = ok, flagged, unknown. `headerText` = `layerLabel(layer, "short")`; the column keeps
     its `textAlign: "center"`, `minWidth: 150` and the category's left line (`:241-245`).
   - `footer` is passed only when `territorialAnalysisResults` exists, the search is empty and
     `!hasActiveFilters(rows, columns, filters)`.
   - `empty`: `t("common:dataTable.noRows")` ("Ninguna fila coincide con la búsqueda o los
     filtros." / "No row matches the search or the filters.").
   - `aria-label`: `t("territorialAnalysis:results.byPolygonTitle")`.
   `LayerResultsSection` drops its own frame `Box` (`:90-110`) and renders `LayerResultsTable`
   directly in the section, whose `sx` keeps `maxHeight: RESULTS_SECTION_HEIGHT`, `display: flex`,
   `flexDirection: column`.
5. **Full width.** `FlowPage` takes `wide?: boolean`; with it the inner box's `maxWidth` is
   `"none"` instead of `FLOW_CONTENT_MAX_WIDTH`. The page's side padding stays. The stage 2
   results page passes `wide`; the flow header's stepper keeps its width. A full-width bottom bar
   (`flow-sticky-footer`) keeps aligning its content with the page's.
   - Rejected: breaking only the table section out to the viewport. The head's search and
     download would stay at 1,180 px while the table ran past them.
6. **Texts.** New keys under `common:dataTable`, in es and en: `sortAsc`, `sortDesc`,
   `sortAscNumber`, `sortDescNumber`, `search`, `selectAll`, `clear`, `apply`, `filterColumn`,
   `filterColumnActive`, `blank`, `tooMany` and `noRows`.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `components/page/flow/FlowDataTable.tsx` (new) | With `table-layout: auto`, a virtualized table sizes its columns from the rows in view, so widths can shift while scrolling; and without `initialRect` jsdom renders no virtual rows. | `FarmRowsTable.tsx:90-100` accepts the same trade-off and sets `initialRect`. |
| `components/page/flow/FlowDataTable.tsx` | An empty state that replaces the whole table hides the funnels, and a filter could then never be cleared. | Decision 1 keeps the head. |
| `components/page/flow/ColumnFilterMenu.tsx` (new) | An ID column of thousands of values as checkboxes freezes the menu. | Decision 3 caps the list at 200. |
| `utils/dataTable.ts` (new) | An inclusion list ("show only these") silently hides values that appear later (new farms, rows moving between tabs). | Decision 2 stores exclusions. |
| `components/page/territorialAnalysis/LayerResultsTable.tsx` | The footer's counters count every visible farm (`useNoObservationsCountByMap`, `hooks/useNoObservationsCountByMap.tsx:10-11`), so a footer under filtered rows would disagree with them. Its pills lose the generic `ChipCell`'s `minWidth: 55` if the base style isn't carried over. | `LayerResultsTable.tsx:197-219`; `Table.tsx:64-76`. Last changed in #149, #148, #144. |
| `components/page/territorialAnalysis/LayerResultsTable.test.tsx` | Its header assertions read the first two `row`s as the group and header rows (`:79-98`, `:148-160`); extra header rows or a filter button's name inside the `columnheader` text change them. | `LayerResultsTable.test.tsx:79-98`, `:141-161`. |
| `components/page/territorialAnalysis/LayerResultsSection.tsx` | The frame moves into `FlowDataTable`; leaving the section's frame would nest two scrollers and unstick the header. The map branch must keep its own frame and height. | `LayerResultsSection.tsx:78-111`; commit 44ad8c5 (map height). |
| `components/page/territorialAnalysis/LayerResultsSection.test.tsx` | It reads `.MuiTableContainer-root` inside the frame (`:62-65`), which no longer exists. | `LayerResultsSection.test.tsx:58-66`. |
| `components/page/flow/FlowPage.tsx` | Upload pages, the layers page and the report also use `FlowPage`; changing the default width changes them. | `grep` of `<FlowPage`: `UploadPageContent.tsx:15`, `TerritorialAnalysisLayersPageContent.tsx:399`, `ReportPageContent.tsx:45`. Last changed in #147. |
| `app/[locale]/territorial-analysis/page.tsx` | A server component: `wide` is a static prop, nothing else changes. | `page.tsx:37`. |
| `locales/es/common.json`, `locales/en/common.json` | A key in one locale fails `locales.test.ts`; a literal key the code names but the file lacks fails `usedKeys.test.ts`. | `apps/web/README.md`, "Testing". |
| `components/page/flow/FlowDataTable.test.tsx`, `components/page/flow/FlowPage.test.tsx`, `utils/dataTable.test.ts` (new) | jsdom applies no media queries and no layout: assert base computed styles, roles and counts only. | `FarmRowsTable.test.tsx` (clientHeight spy). |

## Contracts and wiring

- API contract: N/A — no route, request or response changes; the table reads what `DataContext`
  already holds.
- Data shape: `ColumnFilters` (Decision 2) is component state only; nothing is stored or sent.
- Cross-stack wiring: N/A — web only; no env var, no infra.
- Signal tracing: N/A — no marker, state or verdict for another pipeline stage.

## Risks / Trade-offs

- [Column widths shift while scrolling a virtualized table] → Same trade-off as the upload list;
  the layer columns keep `minWidth: 150`. If the review finds it disturbing, a follow-up can fix
  the widths with `table-layout: fixed`.
- [Filters reset on leaving the page] → Settled by the user: they are a view aid, not a choice the
  flow keeps.
- [The table is wider than the stepper above it] → Settled by the user (full width); the head and
  the cards widen with it.
