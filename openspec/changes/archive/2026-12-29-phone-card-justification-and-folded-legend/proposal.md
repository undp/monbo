## Why

Two small problems found in the phone QA of 2026-12-28. Stage 2's result cards reuse the table's
justification cell. On a card, "+ Agregar" has no column header to explain it, so it reads as
"add to the report". With a justification already written, the card shows only a message icon:
its tooltip needs hover, so a phone never shows the text. Separately, the map's layer legend opens
expanded and covers a large part of the map, on a phone's 360 px map most of all.

## What Changes

- On a phone card, the justification gets its own labelled section at the end of the card:
  - Without a justification: an outlined blue button, full width, "Agregar justificación".
  - With one: the label "Justificación", the text cut to two lines, and an "Editar" text button.
  - Both open the same justification modal as the table.
- The desktop table's justification cell does not change ("+ Agregar" under the "Justificación"
  header, and the icon with its tooltip).
- The map legend starts folded on every screen size: only the layer's name and "Mostrar leyenda".
  The user unfolds it. The fold state lasts while the map view is mounted.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `territorial-analysis`: "On a phone the results are cards" (the card's justification section)
  and "The legend folds and the farm's detail is in the side panel" (the legend starts folded).

## Impact

- Web only: `components/page/territorialAnalysis/LayerResultCard.tsx`, a new card section
  component, `MapView.tsx`, the `territorialAnalysis` locales (es, en) and their tests.
- No API, contract, environment variable or data change.

## Non-goals

- Changing the table's justification cell or the justification modal.
- Remembering the legend's fold state across visits or across layer changes after a remount.
- Any other phone adjustment of the batch (search, drawing steps, sharing): other changes.
