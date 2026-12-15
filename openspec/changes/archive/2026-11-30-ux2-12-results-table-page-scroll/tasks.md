Groups 1 and 2 are disjoint in files. Group 2 relies on group 1's frame (it asserts the sections
no longer cap the table). Mutant commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`. Each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use the
equivalent single-site edit and record it in your report.

Tests are written first. A **fix tripwire** must be observed red against the pre-change tree before
the fix. A **regression guard** is green before the change, and its mutant applied to the
post-change tree must turn it red. Every test file is jsdom: there is no layout, so
`window.innerHeight` is 768 and `getBoundingClientRect()` is all zeros.

## 1. The shared table scrolls with the window

Files: apps/web/src/components/page/flow/FlowDataTable.tsx, apps/web/src/components/page/flow/FlowDataTable.test.tsx, apps/web/src/components/page/flow/ColumnFilterMenu.tsx, apps/web/src/components/page/flow/flowTable.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 1.1 Regression guard, in `FlowDataTable.test.tsx`: rewrite "renders only the rows in view from
      100 rows on" (`:101-117`) for the window.
      - Drop the `clientHeight` spy. jsdom's window is 768 px tall.
      - Keep `offsetHeight` at 57 and the 1,000 rows.
      - Assert more than 0 and fewer than 100 rendered rows, and `aria-rowcount` "1001".

      Mutant:
      `--file apps/web/src/components/page/flow/FlowDataTable.tsx --find 'enabled: virtualize,' --replace 'enabled: false,' --test apps/web/src/components/page/flow/FlowDataTable.test.tsx`.
- [x] 1.2 Fix tripwire (red pre-change: the frame's virtualizer ignores the window), new case "follows
      the page's scroll".
      - Render 1,000 rows with `offsetHeight` 57.
      - Inside `act`, `Object.defineProperty(window, "scrollY", { value: 28500, configurable: true })`
        and `fireEvent.scroll(window)`.
      - Assert `screen.getByText("P500")` is there and `screen.queryByText("P0")` is null.
      - Restore `scrollY` to 0 in `afterEach`.

      Mutant:
      `--file apps/web/src/components/page/flow/FlowDataTable.tsx --find 'count: shown.length,' --replace 'count: Math.min(shown.length, 100),' --test apps/web/src/components/page/flow/FlowDataTable.test.tsx`.
- [x] 1.3 Fix tripwire (red pre-change), replacing "scrolls inside its frame under a sticky header"
      (`:128-136`):
      - the frame's computed `overflow-y` is `visible`;
      - `RESULTS_TABLE_FRAME.overflowX` equals `{ xs: "auto", md: "clip" }`;
      - `thead` is `sticky` with `top` `64px` (`${APP_HEADER_HEIGHT}px`).

      Mutants (each alone):
      `--file apps/web/src/components/page/flow/flowTable.ts --find 'overflowY: "visible",' --replace 'overflowY: "auto",' --test apps/web/src/components/page/flow/FlowDataTable.test.tsx`;
      `--file apps/web/src/components/page/flow/FlowDataTable.tsx --find 'top: APP_HEADER_HEIGHT,' --replace 'top: 0,' --test apps/web/src/components/page/flow/FlowDataTable.test.tsx`.
- [x] 1.4 Fix tripwire (red pre-change): extend "has a sticky footer only when given one"
      (`:138-148`). With a footer, `tfoot`'s computed `bottom` is
      `var(--monbo-step-footer-height, 0px)`. Mutant:
      `--file apps/web/src/components/page/flow/FlowDataTable.tsx --find 'bottom: "var(--monbo-step-footer-height, 0px)"' --replace 'bottom: 0' --test apps/web/src/components/page/flow/FlowDataTable.test.tsx`.
- [x] 1.5 Fix tripwire (red pre-change: the menu has two sort items).
      - Replace "announces a dialog popup and groups the sort items in a menu" (`:197-206`) with
        "announces a dialog popup that only filters":
        - the funnel's `aria-haspopup` is `dialog`;
        - after opening "Filtrar Productor", `queryByRole("menu")` and `queryByText(/Ordenar/)` are null.
      - Delete "sorts from the menu and closes it" and "words the sort of a numeric column as smallest
        and largest" (`:263-281`).

      Mutant:
      `--file apps/web/src/components/page/flow/ColumnFilterMenu.tsx --find '<Box sx={{ padding: 1.5, paddingBottom: 0.5 }}>' --replace '<Box role="menu" sx={{ padding: 1.5, paddingBottom: 0.5 }}>' --test apps/web/src/components/page/flow/FlowDataTable.test.tsx`.
- [x] 1.6 Regression guard: "sorts from the header: asc, desc, then the input order" (`:167-177`)
      stays unchanged and green. Mutant:
      `--file apps/web/src/components/page/flow/FlowDataTable.tsx --find 'onClick={() => onSortChange(cycleSort(sort, column.attr))}' --replace 'onClick={() => undefined}' --test apps/web/src/components/page/flow/FlowDataTable.test.tsx`.
- [x] 1.7 Fix tripwire (red pre-change), new case "gives the sort and filter targets 24 px":
      - the button "Productor" (the sort label) has computed `min-height` `24px`;
      - the button "Filtrar Productor" has `min-width` and `min-height` `24px`.

      Mutants (each alone):
      `--file apps/web/src/components/page/flow/FlowDataTable.tsx --find 'sx={{ minHeight: 24 }}' --replace 'sx={{}}' --test apps/web/src/components/page/flow/FlowDataTable.test.tsx`;
      `--file apps/web/src/components/page/flow/FlowDataTable.tsx --find 'minWidth: 24, minHeight: 24' --replace 'minWidth: 0' --test apps/web/src/components/page/flow/FlowDataTable.test.tsx`.
- [x] 1.8 `flowTable.ts`: add `RESULTS_TABLE_FRAME` (design.md Decision 2). `FLOW_TABLE_FRAME`
      stays byte-for-byte.
- [x] 1.9 `FlowDataTable.tsx`: Decisions 1, 2, 3 and 6.
      - `useWindowVirtualizer` with `scrollMargin` measured from `TableBody`.
      - The spacers subtract the margin.
      - The frame uses `RESULTS_TABLE_FRAME` without `flex`/`minHeight`.
      - The sticky offsets and the 24 px targets.
      - Update the doc comment ("scrolls with the page").
      - Keep `data-testid="results-frame"`.
- [x] 1.10 `ColumnFilterMenu.tsx`: Decision 5. Remove the sort block, `sortBy`, the `onSortChange` prop
      and the imports left unused, and update the doc comment ("search, and a checklist"). Stop
      passing `onSortChange` from `FlowDataTable`.
- [x] 1.11 Remove `dataTable.sortAsc`, `sortDesc`, `sortAscNumber` and `sortDescNumber` from
      `locales/es/common.json` and `locales/en/common.json`. Run
      `grep -rn "sortAsc\|sortDesc" apps/web/src`: it must return nothing.

## 2. The results sections lose their height cap

Files: apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsSection.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsSection.test.tsx

- [x] 2.1 Fix tripwire (red pre-change: `maxHeight` is set). In `ValidationResultsTable.test.tsx`,
      rewrite "scrolls the rows inside the frame only, so the header stays in view" (`:384-390`,
      which pins `overflow: auto`) as "lets the page scroll the results":
      - the region "Resultado de la validación" has computed `max-height` `""` or `none`;
      - the region contains the frame `results-frame`, whose `overflow-y` is `visible`;
      - the frame's `thead` is `sticky`.

      Mutant:
      `--file apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx --find 'subtitle={subtitle}' --replace 'subtitle={subtitle} sx={{ maxHeight: 420 }}' --test apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx`.
- [x] 2.2 Fix tripwire (red pre-change), rewriting "keeps the header in view while the table scrolls
      inside its frame" (`LayerResultsSection.test.tsx:58-64`) as "lets the page scroll the table":
      - the region "Resultado por polígono y capa" has no `max-height`;
      - the frame's `overflow-y` is `visible`;
      - `thead` is `sticky` at `top` `64px`.

      Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/LayerResultsSection.tsx --find 'title={t("territorialAnalysis:results.byPolygonTitle")}' --replace 'title={t("territorialAnalysis:results.byPolygonTitle")} sx={{ maxHeight: 420 }}' --test apps/web/src/components/page/territorialAnalysis/LayerResultsSection.test.tsx`.
- [x] 2.3 Regression guard: "shows the map and switches back to the table"
      (`LayerResultsSection.test.tsx:48-56`) stays green: the map view is untouched. Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/LayerResultsSection.tsx --find 'searchParamValue={onMap ? "table" : "map"}' --replace 'searchParamValue="map"' --test apps/web/src/components/page/territorialAnalysis/LayerResultsSection.test.tsx`.
- [x] 2.4 `ValidationResultsTable.tsx`: Decision 4.
      - The `FlowSection` has no `sx`.
      - The tabpanel keeps only `role` and `aria-labelledby`.
      - Drop the `RESULTS_SECTION_HEIGHT` import and update the section's comment.
- [x] 2.5 `LayerResultsSection.tsx`: Decision 4. The `FlowSection` has no `sx`, and the map frame keeps
      `RESULTS_SECTION_HEIGHT`.

## 3. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 3.1 Not automatable (jsdom has no layout or sticky painting). After this change's commit, the
      orchestrator runs `pnpm dev` at 1366×768 and at 390×844 and checks:
      1. Stage 1 results with 150+ farms: the wheel over the table scrolls the page, and the header
         sticks under the app header (desktop).
      2. Stage 2 results with the country with the most layers: the footer row of counters sticks
         above the StepFooter, and no column is cut at 1366 px.
      3. On the phone, the stage 2 table scrolls sideways.

      It records the result in the PR. The coder ticks this once the hand-off is in its report.

## 4. Checks

Files: (none expected)

- [ ] 4.1 From `apps/web`, these pass, `src/locales/locales.test.ts` and
      `src/locales/usedKeys.test.ts` included:
      - `pnpm exec tsc --noEmit`
      - `pnpm run lint`
      - `pnpm test`
- [x] 4.2 `openspec validate ux2-12-results-table-page-scroll --strict` passes.
