## Context

- **Stage 1 subtitle:** built at `ValidationResultsTable.tsx:245-256`. It always reads
  `polygonValidation:results:items` with `count: views.length`, every farm of both tabs, and joins it
  with the polygons/points split. The table filters internally, and the page already knows:
  - its search (`searchValue`, `:220`);
  - the rows of the selected tab after the search (`rows`, `:239`);
  - whether a column filter is active (`hasActiveFilters(rows, columns, filters)`, `:407`).

  `applyColumnFilters` is exported from `utils/dataTable` (imported by `FlowDataTable.tsx:25-32`).
- **Stage 2 footer row:** built at `LayerResultsTable.tsx:208-231`. It has one entry per layer
  column (`map_<id>`), is hidden while the search or a column filter narrows the rows, and has no
  label. `FlowDataTable` renders `footer[column.attr] ?? null` per column (`FlowDataTable.tsx:261-266`).
- **Stage 2 header groups:** the first entry is `{ key: "farm", span: FARM_COLUMNS }`, an empty cell
  over ID and Productor (`LayerResultsTable.tsx:233-235`, `FARM_COLUMNS = 2` at `:71`). The ID column
  is `width: "1%", whiteSpace: "nowrap"` (`:136-137`).
- **The layers page's link:** `TerritorialAnalysisLayersPageContent.tsx:429-447`. It is a MUI `Link`
  to `localizedPath("/documentation#layers", i18n.language)` with `target="_blank"` and the key
  `territorialAnalysis:uploadDataPage:mapSelectionStep:howToRead` ("Cómo leer cada capa",
  `locales/es/territorialAnalysis.json:16`).
- **`SearchBar`:** renders an `OutlinedInput` with only `placeholder` (`SearchBar.tsx:74-95`). Its
  callers' placeholders are:
  - `polygonValidation:searchPlaceholder` "Buscar polígono o productor" (`polygonValidation.json:12`);
  - `territorialAnalysis:searchPlaceholder` and `reportGeneration:searchPlaceholder`, both "Buscar por
    polígono o productor" (`territorialAnalysis.json:2`, `reportGeneration.json:6`).

This change assumes `ux2-12-results-table-page-scroll` has landed: the table scrolls with the page,
and the footer row sticks above the StepFooter.

## Goals / Non-Goals

**Goals:** MB-31, MB-42, MB-43 (one link) and MB-54, as the proposal lists them.

**Non-Goals:** per-row explanations, a count on stage 2, and the "sin dato" tooltip (see the
proposal).

## Decisions

### 1. The stage 1 count

The subtitle is computed after `columns`. The prescribed code:

```ts
const narrowed = !!searchValue || hasActiveFilters(rows, columns, filters);
const shownCount = useMemo(
  () => applyColumnFilters(rows, columns, filters).length,
  [rows, columns, filters]
);
const subtitle = narrowed
  ? t("polygonValidation:results:itemsOf", { shown: shownCount, count: tabViews.length })
  : [ /* today's items + kinds */ ].filter(Boolean).join(" · ");
```

The new keys are:
- es: `itemsOf_one` "{{shown}} de {{count}} elemento", `itemsOf_other` "{{shown}} de {{count}} elementos";
- en: "{{shown}} of {{count}} item", "{{shown}} of {{count}} items".

When narrowed, the polygons/points split is left out: it counts every farm, not the shown ones.

- *Rejected: total = every farm of both tabs.* The audit's "1 de 10" was measured before the tabs
  existed. Each tab label now shows its own total, so "1 de 5" matches "Polígonos inconsistentes (5)".
- *Rejected: an `onShownChange` callback from `FlowDataTable`.* It would set state from a child's
  render. The page already has `rows`, `columns` and `filters`, and the helper is pure.

### 2. The stage 2 total row label

The footer's `reduce` starts from:

```ts
{ producer: <Box component="span" sx={{ fontWeight: 700, color: FLOW_COLORS.ink }}>{t("territorialAnalysis:results.totalNoObservations")}</Box> }
```

instead of `{}`. The new keys are es "Total sin observaciones" and en "Total with no findings", under
`territorialAnalysis:results`. The footer is still `undefined` while searching or filtering, so the
label hides with the counters.

- *Rejected: the label in the ID column.* That column is `width: 1%` and `nowrap`
  (`LayerResultsTable.tsx:136-137`). The label would widen every ID cell. The settled decision named
  the ID column; the Productor cell is the same row, next to it, and keeps the table's widths.
- *Rejected: "Total libres", the audit's wording.* "Libre" is the deforestation category's `ok`
  label, and another category's counters would read wrong.

### 3. One "Cómo leer cada capa" link in the header

The `farm` header group gets a `label`:
- a MUI `Link`, the same as the layers page's (same key, same `href`, `target="_blank"`,
  `rel="noopener"`, `NorthEastRoundedIcon` with `aria-hidden`);
- with `sx` `textTransform: "none"` and `letterSpacing: 0`, because the band's `th` style is uppercase
  (`flowTable.ts:19-30`), and `color: FLOW_COLORS.blue`.

It needs `Link` from `@mui/material`, `localizedPath` from `@/utils/languageChange`, and
`FLOW_COLORS`.

- *Rejected: the link in the section's header.* The section header already holds the search and the
  map toggle (`LayerResultsSection.tsx:36-65`). The user asked for the table's header.

### 4. Named search fields

`SearchBar` gets an optional `ariaLabel?: string` prop and passes
`inputProps={{ "aria-label": ariaLabel ?? placeholder }}` to the `OutlinedInput`. No caller changes:
every placeholder already says what is searched.

## Data shape / API contract / cross-stack wiring

N/A. Presentation and i18n only.

## Signal tracing

N/A. No signal between stages.

## Failure modes

- **A narrowed count computed over other rows than the table's.** The page and `FlowDataTable` would
  disagree. Both call `applyColumnFilters` on the same `rows`, `columns` and `filters`. The table also
  sorts, which doesn't change the count.
- **The link inside a sortable header.** The group row has no sort or filter controls
  (`FlowDataTable.tsx:162-170`), so pressing the link does nothing else.

## Risks / Trade-offs

- [A long translation of "Cómo leer cada capa" in the narrow band] → The group cell spans ID and
  Productor, and Productor is the widest farm column.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx` | The subtitle test pins today's text; the tab counts must stay the tabs' totals (spec "Two tabs split the results"). | `ValidationResultsTable.test.tsx:356-361`; d2ce848. |
| `apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx` | The footer must stay hidden while searching or filtering; a test pins the first group cell as empty. | `LayerResultsTable.tsx:208-210`; `LayerResultsTable.test.tsx:80-84`; 0951429. |
| `apps/web/src/components/reusable/inputs/SearchBar.tsx` | Used by four screens: a required prop would break them all. | Callers: `app/[locale]/polygons-validation/page.tsx`, `LayerResultsSection.tsx:50`, `MapView.tsx`, `ReportFarmList.tsx`; 3974f4e. |
| `apps/web/src/locales/{es,en}/{polygonValidation,territorialAnalysis}.json` | Parity and used-keys tests. | `src/locales/locales.test.ts`, `src/locales/usedKeys.test.ts`. |
| Test files | No other known hazard. | — |
