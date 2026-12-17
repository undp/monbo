Groups 1, 2, 3 and 4 are mutually disjoint in files (2 imports 1; 4 imports 1 and 2). This change
builds on `flow-sticky-footer` (`RESULTS_SECTION_HEIGHT`) and comes before
`validation-results-tabs`. Mutant commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`; each
`--find` literal is the code design.md prescribes. Where the final code spells it differently,
adapt the find to the equivalent single-site edit and record it in your report. All tests are
new or rewritten here, so every "fix tripwire" is red pre-change because the code it names does
not exist yet.

## 1. Pure helpers for filters and sort

Files: apps/web/src/utils/dataTable.ts, apps/web/src/utils/dataTable.test.ts

- [x] 1.1 `dataTable.test.ts` (new), written first. Fix tripwires, with a two-column fixture
      (producer, crop) of 5 rows:
      a) `applyColumnFilters` hides the rows whose value a column hides, combines two columns,
         and ignores the column passed as `except`. Mutant:
         `--file apps/web/src/utils/dataTable.ts --find 'column.attr !== except' --replace 'true' --test apps/web/src/utils/dataTable.test.ts`.
      b) `distinctValues` counts each value, orders labels naturally ("F2" before "F10") and
         honours `filter.order`. Mutant: `--find 'numeric: true' --replace 'numeric: false'`
         (same file and test).
      c) `isColumnFilterActive` is false when the hidden keys are absent from the rows and true
         when one row has one; `hasActiveFilters` is true when any column is. Mutant: in
         `isColumnFilterActive`, `--find 'rows.some(' --replace 'rows.every('` (single site).
      d) `nextHidden(previous, listed, kept)` keeps previously hidden keys that are not listed and
         hides every listed key not kept. Mutant:
         `--find 'previous.filter((key) => !listed.includes(key))' --replace '[]'`.
      e) `sortRows` orders by `sortValue` asc and desc and keeps the input order for `null`;
         `cycleSort` goes asc → desc → null on one column and restarts at asc on another. Mutant:
         `--find 'sort.order === "asc" ? { attr, order: "desc" } : null' --replace '{ attr, order: "desc" }'`.
- [x] 1.2 Implement `utils/dataTable.ts` as design.md Decision 2 describes (`ColumnFilters`,
      `applyColumnFilters`, `distinctValues`, `isColumnFilterActive`, `hasActiveFilters`,
      `nextHidden`, `sortRows`, `cycleSort`), each with a doc comment.

## 2. Shared table and column menu

Files: apps/web/src/components/page/flow/FlowDataTable.tsx, apps/web/src/components/page/flow/ColumnFilterMenu.tsx, apps/web/src/components/page/flow/FlowDataTable.test.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 `FlowDataTable.test.tsx` (new), written first: a harness holding `sort` and `filters`
      in `useState`, rows `{ id, producer, crop, n }`, `I18nextProvider` (es). Layout cases (fix
      tripwires):
      a) 1,000 rows with `vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600)`
         (as `ReportPageContent.test.tsx:287-301`): between 1 and 99 body rows are rendered and the
         `table` has `aria-rowcount="1001"`; 12 rows render 12. Mutant:
         `--file apps/web/src/components/page/flow/FlowDataTable.tsx --find '> VIRTUALIZE_FROM' --replace '> Infinity' --test apps/web/src/components/page/flow/FlowDataTable.test.tsx`.
      b) the `results-frame` has computed `overflow: auto` and the `thead` has `position: sticky`,
         `top: 0px`. Mutant: `--find 'position: "sticky", top: 0' --replace 'position: "static", top: 0'`.
      c) with a `footer`, the `tfoot` is `position: sticky`, `bottom: 0px`; without it there is no
         `tfoot`. Mutant: `--find 'position: "sticky", bottom: 0' --replace 'position: "static", bottom: 0'`.
      d) `rows={[]}`: the column headers and their filter buttons stay, and the `empty` content
         shows in one cell spanning every column. Mutant: `--find '{empty}' --replace '{null}'`.
      e) clicking a row calls `onRowClick` with that row. Mutant:
         `--find 'onClick={onRowClick ? () => onRowClick(row) : undefined}' --replace 'onClick={undefined}'`.
      f) pressing the "Productor" header three times orders the rows asc, desc, then back to the
         input order. Mutant: `--find 'cycleSort(sort, ' --replace 'cycleSort(null, '`.
- [x] 2.2 Menu cases in the same file (fix tripwires; mutants run against
      `ColumnFilterMenu.tsx` unless named otherwise):
      a) "Filtrar Productor" opens a menu listing "(Seleccionar todo)" and each producer with its
         count; unticking one and pressing "Aplicar" removes its rows, and the button is then
         named "Filtrar Productor (filtro aplicado)". Mutant (`FlowDataTable.tsx`):
         `--find '"common:dataTable.filterColumnActive"' --replace '"common:dataTable.filterColumn"'`.
      b) typing in the menu's search narrows the list; "Aplicar" then keeps only the listed,
         ticked values; unticking "(Seleccionar todo)" turns "Aplicar" off. Mutant:
         `--find 'disabled={keptCount === 0}' --replace 'disabled={false}'`.
      c) cascading: after hiding a crop, Productor's menu lists only the producers left, and the
         crop's own menu still lists the hidden crop, unticked. Mutant:
         `--find 'applyColumnFilters(rows, columns, filters, attr)' --replace 'applyColumnFilters(rows, columns, filters)'`.
      d) "Ordenar de Z a A" sorts desc and closes the menu; a `sortKind: "number"` column offers
         "Ordenar de mayor a menor". Mutant:
         `--find '"common:dataTable.sortDescNumber"' --replace '"common:dataTable.sortDesc"'`.
      e) a column of 250 distinct values lists 200 checkboxes and "Se muestran 200 de 250". Mutant:
         `--find 'MAX_LISTED_VALUES = 200' --replace 'MAX_LISTED_VALUES = 300'`.
      f) "Limpiar" brings the column's hidden rows back. Mutant: make "Limpiar" call
         `onFiltersChange(filters)` instead of dropping the column's key (single site).
- [x] 2.3 Add the `common:dataTable` keys of design.md Decision 6 to both locales: es "Ordenar de
      A a Z", "Ordenar de Z a A", "Ordenar de menor a mayor", "Ordenar de mayor a menor", "Buscar",
      "(Seleccionar todo)", "Limpiar", "Aplicar", "Filtrar {{column}}", "Filtrar {{column}}
      (filtro aplicado)", "(Vacías)", "Se muestran {{shown}} de {{total}}: busca para encontrar el
      resto.", "Ninguna fila coincide con la búsqueda o los filtros."; en "Sort A to Z", "Sort Z
      to A", "Sort smallest to largest", "Sort largest to smallest", "Search", "(Select all)",
      "Clear", "Apply", "Filter {{column}}", "Filter {{column}} (filter applied)", "(Blanks)",
      "Showing {{shown}} of {{total}}: search to find the rest.", "No row matches the search or
      the filters.".
- [x] 2.4 Implement `FlowDataTable.tsx` and `ColumnFilterMenu.tsx` (design.md Decisions 1 and 3).

## 3. Full-width results page

Files: apps/web/src/components/page/flow/FlowPage.tsx, apps/web/src/components/page/flow/FlowPage.test.tsx, apps/web/src/app/[locale]/territorial-analysis/page.tsx

- [x] 3.1 `FlowPage.test.tsx` (new), written first: the content box (the page's first child's
      first child) has computed `max-width: 1180px` without `wide` (regression guard; mutant
      `--file apps/web/src/components/page/flow/FlowPage.tsx --find 'wide ? "none" : FLOW_CONTENT_MAX_WIDTH' --replace '"none"' --test apps/web/src/components/page/flow/FlowPage.test.tsx`)
      and `max-width: none` with `wide` (fix tripwire; mutant `--find 'wide ? "none" : FLOW_CONTENT_MAX_WIDTH' --replace 'FLOW_CONTENT_MAX_WIDTH'`).
- [x] 3.2 Add `wide` to `FlowPage` (design.md Decision 5) and pass it in
      `app/[locale]/territorial-analysis/page.tsx`. Not testable as a server component render;
      check by reading that the page renders `<FlowPage wide>` and say so in your report.

## 4. Stage 2 results table on the shared table

Files: apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsSection.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsSection.test.tsx

- [x] 4.1 Fix tripwire, written first and observed red, in `LayerResultsTable.test.tsx` (fixture
      of `:47-54`: F01 0, F02 0.005, F03 0.02, F04 0.05, F05 null on GFW): "Filtrar GFW" lists
      "Libre de deforestación (3)", "Con deforestación (1)", "Sin dato (1)" in that order;
      keeping only "Con deforestación" leaves the F04 row, GFW's button reads "Filtrar GFW (filtro
      aplicado)" and the footer counter ("3") is gone. Red pre-change (no filter button). Mutant
      for the footer:
      `--file apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx --find '!hasActiveFilters(rows, columns, filters)' --replace 'true' --test apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx`.
- [x] 4.2 Fix tripwire (same file): "Filtrar ID" and "Filtrar Productor" exist, and a layer
      without category ("Sin categoría", `:112-124`) lists only "Sin dato". Mutant: remove the
      `filter` of the Productor column (single site). Regression guards (same file):
      a) pressing GFW's header twice puts F04 (the largest finding) first. Mutant:
         `--find 'findingRatio(value, rule.polarity)' --replace '0'`.
      b) an `ok` pill's `.MuiChip-root` keeps computed `min-width: 55px`. Mutant:
         `--find 'minWidth: 55, ' --replace ''`.
      Every existing case (`:46-175`) stays green; adjust only how rows and header cells are
      located if the markup requires it, never what they assert.
- [x] 4.3 In `LayerResultsSection.test.tsx`, replace `:58-66` with a regression guard: the
      `results-frame` has `overflow: auto`, holds the `table`, and its `thead` is
      `position: sticky`. Mutant:
      `--file apps/web/src/components/page/flow/FlowDataTable.tsx --find 'position: "sticky", top: 0' --replace 'position: "static", top: 0' --test apps/web/src/components/page/territorialAnalysis/LayerResultsSection.test.tsx`.
- [x] 4.4 Implement design.md Decision 4: `LayerResultsTable` on `FlowDataTable` with its own
      `sort` and `filters` state; `LayerResultsSection` without its frame `Box` for the table
      (the map branch unchanged).

## 5. Manual check (handed to the orchestrator)

Files: (none expected)

- [x] 5.1 jsdom has no layout. After this change's commit, the orchestrator opens the stage 2
      results with `pnpm dev` at 1920×1080 and 1366×768 with an Excel of at least 1,000 farms:
      the page spans the width; scrolling the table is smooth and the header and footer stay;
      the GFW menu filters and cascades; column widths don't jump in a way that hides content.
      It records the result in the PR. The coder ticks this once the hand-off is in its report.

## 6. Check

- [x] 6.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass
      (`src/locales/locales.test.ts` and `src/locales/usedKeys.test.ts` included);
      `openspec validate results-data-table` passes.
