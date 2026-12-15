## Context

- **Today's page** (`apps/web/src/app/[locale]/polygons-validation/page.tsx:30-61`): `FlowPage` >
  `FlowPageHead` (search + download) > `ValidationKpis` > `ValidationResultsTable` > `PageFooter`.
- **The cards filter the table.** `ValidationKpis` (`components/page/polygonsValidation/ValidationKpis.tsx`)
  renders three `ButtonBase` cards with `aria-pressed` (`:92-94`) that toggle `useResultsFilter`
  (`:27`, `:47-70`), which keeps `?status=ready|overlap|error` in the URL and removes it on a
  second press (`hooks/useResultsFilter.ts:10-30`). The counts and the filter share one rule,
  `matchesResultsFilter` (`utils/validationResults.ts:211-234`): ready = status ≠ `NOT_VALID`;
  overlap / error = `NOT_VALID` with an overlap / a geometry inconsistency (a farm with both counts
  in both).
- **The table** is `ValidationResultsTable` (`components/page/polygonsValidation/ValidationResultsTable.tsx`):
  - it builds `farmValidationViews` (`:243-249`), filters them by the card (`:250-254`), searches
    them by ID, producer and crop (`:49`, `:255-256`) and sorts them with `useSortedTable` and
    `sortKey` (`:238`, `:203-220`, `:269-277`);
  - its columns are ID, Productor, Cultivo, Producción, Área, Tipo, Origen and Estado; Tipo and
    Origen don't sort (`:284-316`);
  - Origen is `originText`: "Dibujo" for a drawn farm, else the file name, "—" without one
    (`:182-190`);
  - Estado is `StatusCell` with "Revisar" (`:118-180`), ordered by `KIND_ORDER` (`:195-201`);
  - the header holds "Mostrar todos" while a card filters, and "Agregar más polígonos" (`:366-388`);
  - the section is capped at `RESULTS_SECTION_HEIGHT` and the frame scrolls (`:391-446`);
  - the overlap modal's view is looked up among **all** views, not the filtered ones
    (`:279-282`), so it stays open when its farm leaves the filtered list.
- **The manual validation's notice** says "Polígono <id> incluido / excluido de la validación
  manual" (`FarmOverlapsModal.tsx:78-93`; keys at `locales/es/polygonValidation.json:18-23`).
- **History.** #147 (`openspec/changes/archive/2026-11-25-stage-one-unified-table/proposal.md:3`,
  `:24`) removed the "Válidos" / "Con inconsistencias" tabs to follow mockup v2. The design review
  of 2026-11-27 brings two tabs back, in the v2 look; the user settled it.
- **The shared table** comes from `results-data-table`: `FlowDataTable` (sort, Excel-like
  filters stored as hidden values per column, virtualization, sticky header, empty row) and
  `utils/dataTable.ts`, plus `FlowPage`'s `wide`.

## Goals / Non-Goals

**Goals:**
- Two tabs that partition the farms, kept in the URL, with a sensible default.
- Informational summary cards.
- The stage 1 table on `FlowDataTable`, with the settled filters and sorts, a clamped Origen, at
  full width.
- A notice when a manual validation moves a farm between tabs.

**Non-Goals:**
- Filtered exports, new statuses, a third tab, filters in the URL, changes to the modals' content.

## Decisions

1. **The tab is derived from the status.** In `utils/validationResults.ts`, replace
   `ResultsFilter`, `RESULTS_FILTERS`, `parseResultsFilter` and `matchesResultsFilter`
   (`:211-234`) with:
   - `export type ValidationKpi = "ready" | "overlap" | "error";` and
     `countsInKpi(view, kpi)`, the same rule as `matchesResultsFilter` (only renamed: the cards
     no longer filter), so its first line reads
     `if (kpi === "ready") return view.status !== FarmValidationStatus.NOT_VALID;`;
   - `export type ValidationTab = "valid" | "inconsistent";`;
   - `validationTabOf(view)`:
     `view.status === FarmValidationStatus.NOT_VALID ? "inconsistent" : "valid"` — the same
     split as the "ready" card, so the tab counts equal the cards' "listos" and its complement;
   - `parseValidationTab(value: string | null): ValidationTab | null`, reading
     `const VALIDATION_TABS: ValidationTab[] = ["valid", "inconsistent"];` (unknown values,
     including the old `ready|overlap|error`, give null);
   - `defaultValidationTab(views)`: `"inconsistent"` when
     `views.some((view) => validationTabOf(view) === "inconsistent")`, else `"valid"`.
2. **`useValidationTab` replaces `useResultsFilter`.** New `hooks/useValidationTab.ts`:
   `useValidationTab(views): [ValidationTab, (tab: ValidationTab) => void]`. It reads
   `parseValidationTab(searchParams.get("status")) ?? defaultValidationTab(views)`; the setter
   sets `status` and calls `replace(`${pathname}?${params}`, { scroll: false })`, keeping the
   search. While the URL has no `status`, the default follows the data: validating the last
   inconsistent farm switches an unchosen view to "Polígonos válidos". `useResultsFilter.ts` is
   deleted.
   - Rejected: keeping the tab in component state. The user settled on the URL, like the search.
3. **Tabs in the section, the table as their panel.** `ValidationResultsTable`:
   - computes `views`, the tab with `useValidationTab(views)`, the counts per tab over **all**
     views (not narrowed by the search or the filters), and `rows` = the tab's views narrowed by
     the search (`useSearch` with `SEARCH_KEYS`, as today);
   - renders, between the section's header and the table, MUI `Tabs` (`value={tab}`,
     `onChange={(_, value: ValidationTab) => setTab(value)}`,
     `aria-label` = the section's title) with two `Tab`s, "valid" first:
     `t("polygonValidation:results:tabs:valid", { amount })` and
     `t("polygonValidation:results:tabs:inconsistent", { amount })` (`amount` formatted with
     `formatNumber`). The v2 look: sentence case, 14.5 px, `fontWeight: 600`, `FLOW_COLORS.ink2`,
     the selected one `FLOW_COLORS.blue` with a 3 px blue indicator, a `FLOW_COLORS.line` hairline
     under the row. Each `Tab` has an `id`; the table is wrapped in `role="tabpanel"` with
     `aria-labelledby` the selected tab's id;
   - renders `FlowDataTable` with its own `sort` and `filters` state
     (`const [filters, setFilters] = useState<ColumnFilters>({});`), not keyed by
     the tab, so filters and sort last across tab switches (filters are hidden values: a value
     hidden on one tab hides nothing on a tab whose rows don't have it);
   - drops "Mostrar todos" and `useSortedTable`; keeps "Agregar más polígonos" and the three
     modals; a row click opens `PolygonDetailModal` with `{ cells: {}, data: farm }` as today's
     `RowData` (`:239`, `:447-451`);
   - `empty`: with no search and no active column filter (`hasActiveFilters`),
     `t("polygonValidation:results:emptyValid")` / `emptyInconsistent` for the tab; otherwise
     today's `t("polygonValidation:noResults")`; both with the `MomboIcon` as today (`:420-436`).
4. **Columns** (`FlowColumn<FarmValidationView>`), header texts as today:
   - **ID:** `FLOW_TABLE_ID`; sort numeric when every ID of the tab's rows is numeric (today's
     `:271`); filter by ID.
   - **Productor, Cultivo:** sort without diacritics, lower case (today's `:207-210`); filter by
     value.
   - **Producción, Área:** sort only, `sortKind: "number"`, values as today (`:211-214`); right
     aligned, `NARROW`.
   - **Tipo:** `FarmTypeLabel`; sort and filter by `"point"` / `"polygon"`, labelled
     `t("common:point")` / `t("common:polygon")`.
   - **Origen:** sort by `originText` (lower case), filter by it with `""` for a farm without
     origin (the menu labels it "(Vacías)"); rendered as a `span` with `title={origin}`,
     `display: "-webkit-box"`, `WebkitLineClamp: 2`, `WebkitBoxOrient: "vertical"`,
     `overflow: "hidden"`, `color: FLOW_COLORS.ink2`, and `minWidth: 160`. The full text stays in
     the DOM, so screen readers read all of it.
   - **Estado:** `StatusCell` as today; sort by `KIND_ORDER`; filter by `view.kind`, labelled
     "Listo" (`results:status:ready`), "Validado manualmente" (`results:status:validatedManually`),
     "Superposición" (`results:statusKinds:overlap`, new) and "Error de geometría"
     (`results:statusKinds:geometryError`, new), ordered by `KIND_ORDER`. Each tab only shows the
     kinds it has.
5. **Informational cards.** `ValidationKpis` drops `useResultsFilter` and counts with
   `countsInKpi`. The row becomes `Box component="ul"` (no bullets, no padding, same grid) and
   each card a `Box component="li"` with today's look minus `aria-pressed`, `onClick`, hover and
   focus styles (`:89-115`); the border is always `FLOW_COLORS.line`. The doc comment says the
   cards count, and the tabs split.
6. **The move notice.** `FarmOverlapsModal`'s `toggle` keeps its status change and shows one
   notice: `t(validated ? "polygonValidation:manualValidation:movedToInconsistent" : "polygonValidation:manualValidation:movedToValid", { id: farm.id, interpolation: { escapeValue: false } })`,
   type `info`. The old `manualValidation:snackbarAlert` keys are deleted in both locales. The
   modal stays open (its view comes from all views, `:279-282`), so the user sees the control
   they just changed.
7. **Full width.** `app/[locale]/polygons-validation/page.tsx` renders `<FlowPage wide>`.
8. **`useSortedTable` goes.** After this change neither results table uses it; delete
   `hooks/useSortedTable.tsx` and its `describe` block in `hooks/useSearch.test.tsx` (`:48-71`;
   `cycleSort` in `utils/dataTable.ts` carries the same rule and is tested there).
9. **Texts** (es / en) in `polygonValidation`: `results:tabs:valid` "Polígonos válidos
   ({{amount}})" / "Valid polygons ({{amount}})"; `results:tabs:inconsistent` "Polígonos
   inconsistentes ({{amount}})" / "Inconsistent polygons ({{amount}})"; `results:emptyValid` "No hay
   polígonos válidos." / "There are no valid polygons."; `results:emptyInconsistent` "No hay
   polígonos inconsistentes." / "There are no inconsistent polygons."; `results:statusKinds:overlap`
   "Superposición" / "Overlap"; `results:statusKinds:geometryError` "Error de geometría" /
   "Geometry error"; `manualValidation:movedToValid` "{{id}} pasó a Polígonos válidos" / "{{id}}
   moved to Valid polygons"; `manualValidation:movedToInconsistent` "{{id}} volvió a Polígonos
   inconsistentes" / "{{id}} moved back to Inconsistent polygons". Removed: `results:showAll`,
   `manualValidation:snackbarAlert:*`.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `utils/validationResults.ts` | The KPI rule must not change while it is renamed: a farm with an overlap and a geometry error counts in both cards, and `VALID_MANUALLY` counts as ready. | `validationResults.ts:220-234`; `validationResults.test.ts:271-289`. Last changed in #147. |
| `utils/validationResults.test.ts` | Its "reads only the known filters from the URL" case (`:290-294`) tests the function that goes. | `validationResults.test.ts:290-294`. |
| `hooks/useResultsFilter.ts` (deleted) / `hooks/useValidationTab.ts` (new) | Any other importer breaks the build; an old `?status=overlap` link must fall back, not crash. | `grep`: only `ValidationKpis.tsx:10` and `ValidationResultsTable.tsx:31` import it. |
| `components/page/polygonsValidation/ValidationResultsTable.tsx` | Looking the reviewed farm up in the tab's rows instead of all views would close the overlap modal the moment its farm changes tab. Keying the table by tab would reset the filters. | `ValidationResultsTable.tsx:279-282`. Last changed in #148, #147. |
| `components/page/polygonsValidation/ValidationResultsTable.test.tsx` | It asserts there are no tabs (`:137`) and a card filter with "Mostrar todos" (`:201-218`); every row lookup assumes all farms on one table. Its harness has no `SnackbarContext` (`:96-111`). | `ValidationResultsTable.test.tsx:134-249`. |
| `components/page/polygonsValidation/ValidationKpis.tsx` / `.test.tsx` | The test finds the cards as buttons and pins the toggle (`:51-86`). | `ValidationKpis.test.tsx:51-86`. Last changed in #147. |
| `components/page/polygonsValidation/FarmOverlapsModal.tsx` | Two notices (old and new) would stack; the ID must not be HTML-escaped (IDs like `CO-001` are safe, but `&` in an ID would read `&amp;`). | `FarmOverlapsModal.tsx:85-93`; `reviewFarm` already uses `escapeValue: false` (`ValidationResultsTable.tsx:157-160`). Last changed in #159. |
| `app/[locale]/polygons-validation/page.tsx` | Server component: only the `wide` prop changes. | `page.tsx:30`. |
| `locales/es/polygonValidation.json`, `locales/en/polygonValidation.json` | Parity and used-keys tests: a removed key still named in code fails `usedKeys.test.ts`. | `apps/web/README.md`, "Testing". |
| `hooks/useSortedTable.tsx` (deleted), `hooks/useSearch.test.tsx` | Deleting it before both tables moved breaks the build. | `results-data-table` moves stage 2; this change moves stage 1. |

## Contracts and wiring

- API contract: N/A — no route, request or response changes; the statuses come from the existing
  `POST /polygons_validation/validate` result held in `DataContext`.
- Data shape: N/A beyond the URL's `status` values (`valid|inconsistent`); nothing is stored.
- Cross-stack wiring: N/A — web only.
- Signal tracing: N/A — no marker, state or verdict for another pipeline stage.

## Risks / Trade-offs

- [Reverting #147's single table] → Settled by the design team and the user; the tabs partition
  the same rows, and the Estado filter keeps the finer split.
- [An unchosen default tab switches when the last inconsistent farm is validated] → It reflects
  the data, and the notice says where the farm went. A tab the user picked stays picked.
- [Long file names clamp to two lines] → The `title` shows the full name, and the filter lists it
  whole.
