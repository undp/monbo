## Why

A comment justifies the results it was written for (`add-result-comments`). When the user runs a
new analysis with other layers or another subset, the results change and the comment may end up
justifying a result that no longer exists, printed in a report that is audit evidence. The client
chose to warn and discard in that case. A recalculation that Monbo starts on its own after a layer
changed keeps the comments: the user did not ask for new results, and the choices are the same.

## What Changes

- "Analizar" on the stage 2 layers page, when at least one polygon has a comment, first asks:
  "Se descartarán los comentarios" — "Hay N polígonos con comentario. Un análisis nuevo cambia los
  resultados que justifican, así que se borrarán.", with "Cancelar" and "Analizar y descartar".
  Cancelling changes nothing. Confirming runs the analysis; the comments are dropped only when it
  succeeds, so a failed analysis keeps the earlier results and their comments.
- A recalculation after a layer change (on opening the layers page with an outdated analysis)
  keeps every comment.
- Loading new farms (stage 1 upload or stage 2 upload) drops every comment, as it drops the
  results.
- Removing a polygon in stage 1 drops that polygon's comment only. When it has one, the "Quitar"
  confirmation adds "También se descarta su comentario." The other comments stay through the
  recalculation the removal triggers.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `territorial-analysis`: a new requirement for when comments are discarded or kept.
- `validation-results`: removing a farm discards its comment, and its confirmation says so.

## Impact

- Web only (`apps/web`). No API or contract change.
- Files: the stage 2 layers page, both upload pages, `useRemoveFarm`, `RemoveFarmButton`, the
  `territorialAnalysis` and `polygonValidation` locales (`es`, `en`), and their tests.
- Depends on `add-result-comments` (the `resultComments` state).

## Non-goals

- Warning before an upload replaces the farms: uploads already drop the results without asking.
- Keeping comments across a new analysis, even for unchanged layers.
- Warning about the recalculation after a layer change: comments are kept there.
