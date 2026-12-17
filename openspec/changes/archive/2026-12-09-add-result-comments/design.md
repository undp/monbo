## Context

The stage 2 results table is `LayerResultsTable`
(`apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx`): a `FlowDataTable` with
two farm columns, ID and Productor (`attr: "producer"` at `:145`), then one column per analysed
layer. A header-group row spans the farm columns with `FARM_COLUMNS = 2` (`:76`, used at `:252`).
A column sorts when it has `sortValue` and filters when it has `filter`
(`apps/web/src/utils/dataTable.ts:8-18`).

The flow's state lives in `DataContext` (`apps/web/src/context/DataContext.tsx`). Each piece that
must survive a language change (which remounts the provider) is a `useKeptState` key listed in
`KeptKey` (`:243`), for example `useKeptState("analysisDraft", null)` at `:313`. `resetAnalysis`
(`:407`) drops the whole flow. A country change with results goes through the restart modal and
`resetAnalysis()` (`apps/web/src/hooks/useCountryChange.ts:109`); without results it re-countries
the farms in place (`:56-73`).

The modals use `BaseModal` (`apps/web/src/components/reusable/BaseModal.tsx:24`) with an icon, a
title, a subtitle and an actions footer. The per-category class of a farm, as the report reads it,
is `farmCategoryResults` (`apps/web/src/utils/farmCategoryResults.ts:34`), already used by the
report page's farm list (`apps/web/src/components/page/reportGeneration/ReportFarmList.tsx:197`).

## Goals / Non-Goals

**Goals:**
- A per-polygon comment the user adds, reads (tooltip), edits and deletes from the results table.
- A comment filter on the table, with the same menu as the other columns.
- Comments kept in the browser flow state, surviving a language change, dropped with the flow and
  with a country change.

**Non-Goals:**
- The report and the exports (`result-comments-in-report`, `result-comments-in-exports`).
- Discarding comments on a new analysis, a new upload or a removed farm
  (`result-comments-lifecycle`).
- Comments per category or layer; search or sort by comment; persistence across a reload.

## Decisions

### D1. A farm-ID → text map in `DataContext`, kept across a language change

`resultComments: Record<string, string>` with `setResultComments`, created with
`useKeptState("resultComments", {})` and added to `KeptKey`. Only trimmed, non-empty texts are
stored. Pure helpers live in a new `apps/web/src/utils/resultComments.ts`:

```ts
export type ResultComments = Record<string, string>;
/** The comments with `farmId`'s set to `text`, trimmed and capped; an empty text deletes it. */
export const withComment = (comments: ResultComments, farmId: string, text: string): ResultComments
/** The comments without `farmId`'s; the same object when it had none. */
export const withoutComment = (comments: ResultComments, farmId: string): ResultComments
```

`withComment` trims with `text.trim()`, caps at `RESULT_COMMENT_MAX_LENGTH` (a new
`export const RESULT_COMMENT_MAX_LENGTH = 500;` in `apps/web/src/config/constants.ts`), and calls
`withoutComment` when the result is empty (`if (!trimmed)`).

`resetAnalysis` adds `setResultComments({});`. The no-results country change in `useCountryChange`
adds `setResultComments({});` next to its `setFarmsData(...)` (`:60`); the restart path is covered
by `resetAnalysis`.

Alternatives rejected:
- *A field on `FarmData`.* `FarmData` is the API's generated type (`interfaces/` re-exports
  `schema.d.ts`), so a field would mean a contract change for data the API must never see, and
  every farm copy (`useCountryChange`, the report's `selectedFarms`) would carry it.
- *Keying comments to the analysis run.* A recalculation after a layer change creates a new run
  (`openspec/specs/territorial-analysis/spec.md`, "Each analysis is a run with its own ID"), and
  the user chose to keep comments then; a run key would drop them.
- *`useState`.* The provider remounts on a language change, which would silently drop every
  comment.

### D2. A cell component and a modal component

- `ResultCommentCell.tsx` (new, `components/page/territorialAnalysis/`): given `comment` and
  `onEdit`, renders a small text `Button` "+ Agregar" when there is no comment, or an
  `IconButton` (`ChatBubbleRoundedIcon`, `aria-label` "Editar comentario") wrapped in a MUI
  `Tooltip` whose title is the comment with `whiteSpace: "pre-line"` and a max width. MUI's
  `Tooltip` opens on hover and on keyboard focus by default.
- `ResultCommentModal.tsx` (new): a `BaseModal` (`maxWidth="sm"`, icon `ChatBubbleRoundedIcon`)
  with the title, the subtitle, a "Resultados de este polígono" list of category chips from
  `farmCategoryResults` (category name plus its `ok`/`flagged` label, or "Sin dato"), a multiline
  `TextField` (`minRows={4}`, `maxRows={8}`, `slotProps.htmlInput.maxLength =
  RESULT_COMMENT_MAX_LENGTH`), a helper line with the counter, and the footer: "Eliminar comentario"
  on the left (only when `initial` is non-empty), "Cancelar" and "Guardar". It holds the draft text
  in local state seeded from `initial` each time it opens, and calls `onSave(text)` or
  `onDelete()`; the table applies `withComment` / `withoutComment`.
- Sizes follow `config/typeScale.ts` (`FONT_SIZE`); colours come from `FLOW_COLORS` and
  `FLOW_RESULT_PILL`, never hardcoded.

### D3. The column in the table

A third farm column `{ attr: "comment", header: t("territorialAnalysis:results.comment.column"),
render: (farm) => <ResultCommentCell …/> , filter: { value: (farm) => (resultComments[farm.id] ?
"with" : "without"), label: … , order: … } }` placed right after `producer`, with no `sortValue`.
`FARM_COLUMNS` becomes 3. The table owns which farm's modal is open (`useState<FarmData | null>`)
and renders one `ResultCommentModal`. `resultComments` joins the `columns` memo's dependencies so a
saved comment re-renders its cell.

The filter makes `hasActiveFilters` true like any other column, so the footer hides while it
narrows the rows, as the spec already says for every column filter.

### D4. Texts

New keys under `territorialAnalysis:results.comment` in `locales/es/` and `locales/en/`:
`column` ("Comentario" / "Comment"), `add` ("+ Agregar" / "+ Add"), `edit` ("Editar comentario" /
"Edit comment"), `withComment` / `withoutComment` (filter labels), `modalTitle`
("Comentario · Polígono n°{{id}}" / "Comment · Polygon no. {{id}}"), `modalSubtitle`
("{{producer}} — saldrá en la ficha de este polígono del informe" / "{{producer}} — it goes in
this polygon's sheet of the report"), `resultsTitle`, `fieldLabel`, `placeholder`, `helper`
("Justifica o da contexto al resultado." / "Justify or give context to the result."), `counter`
("{{count}} / {{max}}"), `delete`, `cancel`, `save`. Spanish uses neutral tú (`interface-copy`).

## Data shape

`resultComments: Record<string, string>`: farm ID → trimmed comment, 1 to 500 characters. Absent
key = no comment. Browser memory only (module-level `keptState`), never `sessionStorage`.

## API contract

N/A: the comment never leaves the browser in this change; no route, model or `schema.d.ts` change.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `context/DataContext.tsx` | A new piece of flow state not in `KeptKey` is lost when the language changes, because the provider remounts | `DataContext.tsx:238-243` (comment above `KeptKey`); archived change `2026-12-03-keep-language-across-navigation` |
| `context/DataContext.tsx` | Module-level kept state leaks between tests unless `resetDataStoreForTests` clears it; it iterates `keptState`'s keys, so a new key is covered | `DataContext.tsx:271-277`, `test/setup.ts` |
| `components/page/territorialAnalysis/LayerResultsTable.tsx` | The header-group row spans `FARM_COLUMNS`; a third farm column with the constant left at 2 shifts every category header one column left | `LayerResultsTable.tsx:76`, `:252`; test "shows only the ID and the producer before the layers" (`LayerResultsTable.test.tsx:149`) |
| `components/page/territorialAnalysis/LayerResultsTable.tsx` | `columns` is memoised; a dependency left out leaves stale cells after saving | `LayerResultsTable.tsx` `useMemo` deps of `columns` |
| `components/page/flow/FlowDataTable.tsx` (read only) | From 100 rows the table virtualises and measures row heights; the cell must stay one line high (icon or short button), never the comment text | `FlowDataTable.tsx:44-47` |
| `hooks/useCountryChange.ts` | Two paths: with results (modal → `resetAnalysis`) and without results (in place); missing the second leaves comments for re-countried farms | `useCountryChange.ts:52-73`, `:107-112` |
| `components/page/territorialAnalysis/ResultCommentModal.tsx` (new) | None known: new file | — |
| `components/page/territorialAnalysis/ResultCommentCell.tsx` (new) | None known: new file | — |
| `utils/resultComments.ts` (new) | None known: new file | — |
| `config/constants.ts` | None known | — |
| `locales/*/territorialAnalysis.json` | A key in one locale only fails `locales.test.ts` | `CLAUDE.md` Testing |

## Signal tracing

N/A: the change introduces no pipeline signal; the comment is user data rendered by the web.

## Risks / Trade-offs

- [A reload loses the comments] → By design (no farm data on the server); the same holds for the
  whole flow today.
- [A free-text field could be used for personal data] → It stays in the browser in this change;
  the follow-up changes print it only where the user exports it, and it never enters usage events
  or the per-farm GeoJSON link.
- [The tooltip of a 500-character comment is tall] → Max width and `pre-line`; the full text is
  also in the modal.

## Open Questions

None.
