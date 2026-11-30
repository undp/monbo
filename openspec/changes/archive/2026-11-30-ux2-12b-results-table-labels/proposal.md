## Why

The UX audit of 2026-11-29 found four labels missing around the results tables:
- **MB-31:** the stage 1 results keep saying "10 elementos" while a search leaves one row.
- **MB-42:** the stage 2 footer counters "flotan sobre las filas sin etiqueta".
- **MB-43:** a farm reads 59 % in one deforestation layer and "Libre" in another with no hint why.
  The user chose a single "Cómo leer cada capa" link in the table's header, not one per row.
- **MB-54:** the search fields have only a placeholder, no accessible name.

## What Changes

- The stage 1 results subtitle says "<shown> de <total> elementos" while the search or a column
  filter narrows the selected tab, where the total is the tab's count. Without a search or filter it
  reads as today.
- The stage 2 footer row gets a label, "Total sin observaciones", in the Productor column. The
  label is generic because each category has its own `ok` label.
- The stage 2 table's empty "farm" header-group cell, over ID and Productor, holds one "Cómo leer
  cada capa" link to `/documentation#layers`, opening in a new tab, as on the layers page.
- `SearchBar` names its input: an `ariaLabel` prop, defaulting to the placeholder. Every current
  placeholder already reads "Buscar (por) polígono o productor".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `validation-results`: a new requirement, so the count follows the search and the column filters.
- `territorial-analysis`: a new requirement, so the results table labels its total row and links to
  how to read the layers.
- `interface-style`: a new requirement, so search fields are named.

## Non-goals

- Explaining each farm's disagreement between layers (a per-row link or tooltip). The user chose
  one link for the whole table.
- The "sin dato" rule's tooltip (MB-44), which belongs to the results map and cards change.
- Counting the stage 2 rows ("N de M"): the audit asked for it on stage 1 only.
- The table's scrolling and the column menu: `ux2-12-results-table-page-scroll`.

## Impact

- Web only:
  - `polygonsValidation/ValidationResultsTable.tsx`
  - `territorialAnalysis/LayerResultsTable.tsx`
  - `reusable/inputs/SearchBar.tsx`
  - their tests
  - `locales/{es,en}/polygonValidation.json` and `locales/{es,en}/territorialAnalysis.json`
- No API, contract or dependency change.
