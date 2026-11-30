## Why

The design review of 2026-11-27 (items 1, 2 and 3) found the stage 1 results hard to read: the
three summary cards double as filters, which users don't discover, and one long table mixes the
farms ready to analyse with the ones that need a look. The team asked to bring back two tabs above
the table, in the v2 look, and to give this table the same spreadsheet behaviour as stage 2
(virtualized, sortable and filterable per column, full width), with the "Origen" column — often a
long file name — clamped to two lines.

## What Changes

- **Two tabs** above the results table: "Polígonos válidos (N)" (valid and validated manually) and
  "Polígonos inconsistentes (N)" (not valid: an overlap and/or a geometry error). They split the
  farms with no overlap between them. The tab is kept in the URL (`?status=valid|inconsistent`,
  replacing `ready|overlap|error`); without one, the page opens on "Polígonos inconsistentes" when
  there is any, else on "Polígonos válidos".
- **The summary cards stay, informational only**: the same three counts, no longer buttons, no
  pressed state; "Mostrar todos" goes.
- **Manual validation moves the farm between tabs**, with a notice: "<ID> pasó a Polígonos
  válidos" (and "<ID> volvió a Polígonos inconsistentes" when undone), replacing today's "incluido
  / excluido de la validación manual" notice.
- **The table moves onto the shared results table** (`results-data-table`): virtualized, every
  column sortable (Tipo and Origen too), Excel-like filters on ID, Productor, Cultivo, Tipo, Origen
  and Estado (Estado by kind: "Listo" / "Validado manualmente" on one tab, "Superposición" / "Error
  de geometría" on the other), Producción and Área sort only. Filters last across tab switches.
- **Origen** shows at most two lines with an ellipsis, the full name on hover.
- **Full width**: the stage 1 results page uses `FlowPage`'s `wide` option.
- **BREAKING (web only):** `useResultsFilter`, `parseResultsFilter` and the `?status=ready|overlap|error`
  values are removed; an old link opens the default tab. `useSortedTable` is removed (no consumer
  left).

## Non-goals

- Exporting the filtered rows or only one tab: the downloads keep exporting everything.
- Changing the statuses, their order, "Revisar", the overlap and geometry modals, or the rule that
  restores manual validations after "Agregar más polígonos".
- A third tab, or splitting "Polígonos inconsistentes" into overlaps and geometry errors (the
  Estado filter does that).
- Column filters in the URL.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `validation-results`: "One table of every farm with its status" and "The summary cards filter
  the table" are replaced by requirements for the two tabs, the filterable table and the
  informational cards; "Reviewing a farm's overlaps" gains the move between tabs and its notice;
  "The results texts are translated" covers the new texts.

## Impact

- Web only: `utils/validationResults.ts`, new `hooks/useValidationTab.ts` (replacing
  `hooks/useResultsFilter.ts`), `components/page/polygonsValidation/ValidationResultsTable.tsx`,
  `ValidationKpis.tsx`, `FarmOverlapsModal.tsx`, `app/[locale]/polygons-validation/page.tsx`,
  removal of `hooks/useSortedTable.tsx`, and their tests.
- i18n keys in `polygonValidation` (es and en): tab labels, empty states, status kinds, the move
  notices; the old manual-validation notice keys go.
- Depends on `results-data-table` (`FlowDataTable`, `utils/dataTable.ts`, `FlowPage`'s `wide`)
  and on `flow-sticky-footer` (`RESULTS_SECTION_HEIGHT`).
