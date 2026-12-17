Groups 1, 2 and 3 are mutually disjoint in files. Mutant commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`. Each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use the
equivalent single-site edit and record it in your report.

Tests are written first. A **fix tripwire** must be observed red against the pre-change tree. A
**regression guard** is green before the change and goes red under its mutant after it.

## 1. Stage 1: the count follows the search and the filters

Files: apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx, apps/web/src/locales/es/polygonValidation.json, apps/web/src/locales/en/polygonValidation.json

- [x] 1.1 Regression guard: "titles the results with what they hold" (`ValidationResultsTable.test.tsx:356-361`)
      stays green: "7 elementos · 2 polígonos y 5 puntos". Mutant:
      `--file apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx --find 'const narrowed = !!searchValue ||' --replace 'const narrowed = true ||' --test apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx`.
- [x] 1.2 Fix tripwire (red pre-change), new case "counts the rows a search leaves": with
      `setSearchParams({ search: "Marta" })`, the subtitle reads "1 de 5 elementos". Mutant:
      `--file apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx --find 'shown: shownCount,' --replace 'shown: tabViews.length,' --test apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx`.
- [x] 1.3 Fix tripwire (red pre-change), new case "counts the rows a column filter leaves": keep only
      "Error de geometría (2)" in Estado's menu (with `filterKeeping`, unticking
      "Superposición (3)"). The subtitle reads "2 de 5 elementos". Mutant:
      `--file apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx --find 'applyColumnFilters(rows, columns, filters).length' --replace 'rows.length' --test apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx`.
- [x] 1.4 Add `results.itemsOf_one` and `results.itemsOf_other` to both locales (design.md
      Decision 1).
- [x] 1.5 Implement Decision 1 in `ValidationResultsTable.tsx`: move the subtitle below `columns`, and
      import `applyColumnFilters`.

## 2. Stage 2: the total row label and the layers link

Files: apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx, apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 2.1 Fix tripwire (red pre-change), extending "labels and counts the farms with the layer's
      category" (`LayerResultsTable.test.tsx:46-62`): the table's `tfoot` contains
      "Total sin observaciones". Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx --find '{t("territorialAnalysis:results.totalNoObservations")}' --replace '' --test apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx`.
- [x] 2.2 Regression guard: "filters a layer by result class and hides the footer counters"
      (`:194-215`) also asserts `queryByText("Total sin observaciones")` is null after "Aplicar".
      Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx --find 'if (hasActiveFilters(filteredData, columns, filters)) return undefined;' --replace '' --test apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx`.
- [x] 2.3 Fix tripwire (red pre-change), changing "groups the layer columns under their category"
      (`:80-84`):
      - the first group cell's text is "Cómo leer cada capa", not `""`;
      - a new assertion: within it, the link "Cómo leer cada capa" has `href` `/documentation#layers`
        and `target` `_blank`.

      Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx --find 'href={localizedPath("/documentation#layers", i18n.language)}' --replace 'href="/"' --test apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx`.
- [x] 2.4 Add `results.totalNoObservations` to both locales (Decision 2).
- [x] 2.5 Implement Decisions 2 and 3 in `LayerResultsTable.tsx`.

## 3. Named search fields

Files: apps/web/src/components/reusable/inputs/SearchBar.tsx, apps/web/src/components/reusable/inputs/SearchBar.test.tsx

- [x] 3.1 Fix tripwire (red pre-change), new case in `SearchBar.test.tsx`: `getByRole("textbox",
      { name: "Buscar polígono o productor" })` is found. A second case renders
      `ariaLabel="Buscar fincas"` and finds the textbox by that name. Mutant:
      `--file apps/web/src/components/reusable/inputs/SearchBar.tsx --find 'inputProps={{ "aria-label": ariaLabel ?? placeholder }}' --replace '' --test apps/web/src/components/reusable/inputs/SearchBar.test.tsx`.
- [x] 3.2 Regression guard: "empties the field from its clear button" stays green. Mutant:
      `--file apps/web/src/components/reusable/inputs/SearchBar.tsx --find 'setSearchTerm("");' --replace '' --test apps/web/src/components/reusable/inputs/SearchBar.test.tsx`.
- [x] 3.3 Implement Decision 4.

## 4. Checks

Files: (none expected)

- [ ] 4.1 From `apps/web`, these pass, the locales' parity and used-keys tests included:
      - `pnpm exec tsc --noEmit`
      - `pnpm run lint`
      - `pnpm test`
- [x] 4.2 `openspec validate ux2-12b-results-table-labels --strict` passes.
