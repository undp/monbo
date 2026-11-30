Groups 1, 2, 3 and 4 are mutually disjoint in files (2 and 3 import 1). This change comes after
`results-data-table` (`FlowDataTable`, `utils/dataTable.ts`, `FlowPage`'s `wide`) and
`flow-sticky-footer`. Mutant commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`; each
`--find` literal is the code design.md prescribes. Where the final code spells it differently,
adapt the find to the equivalent single-site edit and record it in your report.

## 1. Tab and card rules

Files: apps/web/src/utils/validationResults.ts, apps/web/src/utils/validationResults.test.ts

- [x] 1.1 Tests first, in `validationResults.test.ts`, replacing "the summary cards' filters"
      (`:271-295`) with the same four farms (A `VALID`, B `NOT_VALID` overlapping D, C `NOT_VALID`
      empty polygon, D `VALID_MANUALLY`):
      a) fix tripwire: `validationTabOf` gives A valid, B inconsistent, C inconsistent, D valid.
         Mutant:
         `--file apps/web/src/utils/validationResults.ts --find 'view.status === FarmValidationStatus.NOT_VALID ? "inconsistent" : "valid"' --replace 'view.overlaps.length > 0 ? "inconsistent" : "valid"' --test apps/web/src/utils/validationResults.test.ts`.
      b) fix tripwire: `parseValidationTab` reads "valid" and "inconsistent", and gives null for
         "overlap", "ready", "all" and null. Mutant: `--find 'const VALIDATION_TABS: ValidationTab[] = ["valid", "inconsistent"];' --replace 'const VALIDATION_TABS = ["valid", "inconsistent", "overlap"];'`.
      c) fix tripwire: `defaultValidationTab` is "inconsistent" for the four farms and "valid" for
         A and D alone. Mutant: in `defaultValidationTab`, `--find 'views.some(' --replace 'views.every('`.
      d) regression guard: `countsInKpi` keeps today's rule — ready [A, D], overlap [B], error [C]
         (the assertions of `:284-289`). Mutant:
         `--find 'if (kpi === "ready") return view.status !== FarmValidationStatus.NOT_VALID;' --replace 'if (kpi === "ready") return view.status === FarmValidationStatus.VALID;'`.
- [x] 1.2 Implement design.md Decision 1 in `validationResults.ts`, with doc comments.

## 2. Results table with tabs, filters and the move notice

Files: apps/web/src/hooks/useValidationTab.ts, apps/web/src/hooks/useResultsFilter.ts, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx, apps/web/src/components/page/polygonsValidation/FarmOverlapsModal.tsx, apps/web/src/locales/es/polygonValidation.json, apps/web/src/locales/en/polygonValidation.json

- [x] 2.1 Rewrite the harness of `ValidationResultsTable.test.tsx` (`:96-120`) first: wrap it in
      `SnackbarContext.Provider` with an `openSnackbar` spy, and make `router.replace` update the
      search params (`setSearchParams` from the URL it receives) and re-render the same tree, so a
      tab press shows its tab. Fixture `FARMS`/`RESULTS` (`:36-86`) unchanged: valid = CO-001,
      CO-008; inconsistent = CO-003, CO-006, CO-007, CO-005, CO-009.
- [x] 2.2 Fix tripwires, observed red before the implementation:
      a) without `status`, the tabs read "Polígonos válidos (2)" and "Polígonos inconsistentes
         (5)", the inconsistent one has `aria-selected="true"`, and the table lists its 5 farms
         and not CO-001 (replaces the "without tabs" case at `:134-144`). Mutant:
         `--file apps/web/src/hooks/useValidationTab.ts --find '?? defaultValidationTab(views)' --replace '?? "valid"' --test apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx`.
      b) with every farm `VALID`, "Polígonos válidos" is selected; opening "Polígonos
         inconsistentes (0)" shows "No hay polígonos inconsistentes.". Mutant:
         `--file apps/web/src/hooks/useValidationTab.ts --find '?? defaultValidationTab(views)' --replace '?? "inconsistent"'`.
      c) `?status=valid` lists CO-001 and CO-008; `?status=overlap` falls back to the default; with
         `search=Marta`, pressing "Polígonos válidos" calls `router.replace` with
         `/es/polygons-validation?search=Marta&status=valid` and `{ scroll: false }` (replaces
         `:201-218`). Mutant: `--file apps/web/src/hooks/useValidationTab.ts --find '{ scroll: false }' --replace '{ scroll: true }'`.
      d) checking "Validar CO-006 manualmente" in its review removes CO-006 from the inconsistent
         tab, keeps the dialog open, changes the counts to (3) and (4), and calls `openSnackbar`
         once with `{ message: "CO-006 pasó a Polígonos válidos", type: "info" }`. Mutant:
         `--file apps/web/src/components/page/polygonsValidation/FarmOverlapsModal.tsx --find '"polygonValidation:manualValidation:movedToValid"' --replace '"polygonValidation:manualValidation:movedToInconsistent"'`.
      e) in the inconsistent tab, "Filtrar Estado" lists "Superposición (3)" then "Error de
         geometría (2)"; keeping only "Error de geometría" leaves CO-005 and CO-009. Mutant:
         `--find '"polygonValidation:results:statusKinds:geometryError"' --replace '"polygonValidation:results:status:invalidGeometry"'`
         in `ValidationResultsTable.tsx`.
      f) hiding "Luis Pérez" in the inconsistent tab, pressing "Polígonos válidos" and then
         "Polígonos inconsistentes" leaves CO-006 hidden. Mutant: `--find 'onChange={(_, value: ValidationTab) => setTab(value)}' --replace 'onChange={(_, value: ValidationTab) => { setTab(value); setFilters({}); }}'`.
      g) CO-007's Origen cell reads "Dibujo"; in the valid tab CO-001's Origen element has
         `title="fincas.xlsx"`; the "Tipo" and "Origen" headers each hold a sort `button`. Mutant:
         `--find 'title={origin}' --replace ''`.
- [x] 2.3 Regression guards (same file):
      a) the review modal stays open when its farm changes tab — covered by 2.2 d; mutant: look
         the reviewed farm up in the tab's rows instead of all `views` (single site, design.md
         Hazards).
      b) the remaining cases keep their assertions, only locating rows in the right tab: the
         statuses (`:139-143`, CO-001 in the valid tab), area and origin (`:146-157`), the
         two-neighbour review (`:159-175`), the geometry review (`:177-184`), the search
         (`:186-192`), the title (`:194-199`), "Agregar más polígonos" (`:220-239`), and the frame
         (`:241-249`, now: `results-frame` `overflow: auto`, `thead` `position: sticky`).
- [x] 2.4 Add and remove the i18n keys of design.md Decision 9 in both locales.
- [x] 2.5 Implement Decisions 2, 3, 4 and 6: create `useValidationTab.ts`, delete
      `useResultsFilter.ts`, move `ValidationResultsTable` onto `FlowDataTable` with the tabs,
      and change the notice in `FarmOverlapsModal.tsx`.

## 3. Informational summary cards

Files: apps/web/src/components/page/polygonsValidation/ValidationKpis.tsx, apps/web/src/components/page/polygonsValidation/ValidationKpis.test.tsx

- [x] 3.1 Rewrite `ValidationKpis.test.tsx` first. Fix tripwire: the cards are three `listitem`s
      with the counts 2, 1 and 1 (found by their labels), there is no `button`, and with
      `status=error` in the URL no element has `aria-pressed` (replaces `:51-86`). Red pre-change.
      Mutant:
      `--file apps/web/src/components/page/polygonsValidation/ValidationKpis.tsx --find 'component="li"' --replace 'component="button"' --test apps/web/src/components/page/polygonsValidation/ValidationKpis.test.tsx`.
      Regression guard for the counts: the mutant of 1.1 d run with
      `--test apps/web/src/components/page/polygonsValidation/ValidationKpis.test.tsx`.
- [x] 3.2 Implement design.md Decision 5.

## 4. Full width and cleanup

Files: apps/web/src/app/[locale]/polygons-validation/page.tsx, apps/web/src/hooks/useSortedTable.tsx, apps/web/src/hooks/useSearch.test.tsx

- [x] 4.1 `page.tsx` renders `<FlowPage wide>` (design.md Decision 7). A server component: check
      by reading and say so in your report (`FlowPage`'s `wide` is tested in `results-data-table`).
- [x] 4.2 Delete `hooks/useSortedTable.tsx` and the `useSortedTable` block and import of
      `hooks/useSearch.test.tsx` (`:5`, `:48-71`). `grep -rn "useSortedTable\|useResultsFilter\|parseResultsFilter\|matchesResultsFilter" apps/web/src`
      returns nothing.

## 5. Manual check (handed to the orchestrator)

Files: (none expected)

- [x] 5.1 jsdom has no layout. After this change's commit, the orchestrator opens the stage 1
      results with `pnpm dev` at 1366×768 with a file that has valid, overlapping and broken
      farms and a long file name: the tabs and their counts, the default tab, the informational
      cards, the two-line Origen with its hover, the Estado filter, a manual validation moving a
      farm with its notice, and the page at full width with the green bar below. It records the
      result in the PR. The coder ticks this once the hand-off is in its report.

## 6. Check

- [ ] 6.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass
      (`src/locales/locales.test.ts` and `src/locales/usedKeys.test.ts` included);
      `openspec validate validation-results-tabs` passes.
