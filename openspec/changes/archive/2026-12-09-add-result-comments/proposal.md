## Why

The client asked to let the user justify a polygon's result on the stage 2 results page: a
polygon flagged by a layer is often explained by something the analysis cannot see (a crop
renewal, a documented plantation), and today that explanation lives outside Monbo. The comment
is written once on the results table and later printed in the report and the exports (the
follow-up changes `result-comments-in-report` and `result-comments-in-exports`).

## What Changes

- Add a "Comentario" column to the stage 2 results table (`/territorial-analysis`), right after
  "Productor". A polygon without a comment shows a "+ Agregar" text button; one with a comment
  shows a message icon whose tooltip (on hover and on keyboard focus) shows the whole comment.
- Pressing either opens a modal to write, edit or delete the polygon's comment: the polygon's ID
  and producer, its result per category (as the PDF reads it), a multi-line field capped at 500
  characters with a counter, and "Cancelar" / "Guardar", plus "Eliminar comentario" when the
  polygon already has one. Saving trims the text; saving an empty text deletes the comment.
  Closing without saving discards what was typed.
- The column filters by "Con comentario" / "Sin comentario" with the same menu as the other
  columns. It does not sort.
- Keep the comments in the browser's flow state, by farm ID, like the rest of the flow: they
  survive a language change and are lost on a page reload, are never sent to the server and never
  enter a usage event. They are dropped when the flow is reset and when the country changes.
- Comments never change a result, a class, a counter or a filter of a layer column.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `territorial-analysis`: the results table gets a third farm column, "Comentario", with its
  filter; a new requirement states how a polygon's comment is added, shown, edited and kept.

## Impact

- Web only (`apps/web`). No API, contract, `openapi.json`, `schema.d.ts`, raster or numeric
  baseline change.
- Files: `context/DataContext.tsx`, `config/constants.ts`, a new `utils/resultComments.ts`, the
  results table (`LayerResultsTable.tsx`), two new components (`ResultCommentCell.tsx`,
  `ResultCommentModal.tsx`), `hooks/useCountryChange.ts`, the `territorialAnalysis` locales
  (`es`, `en`), and their tests.
- The report, the exports and the EUDR acceptance cases are unchanged by this change.
- `docs/onboarding.md` §2.2 describes the stage 2 results page; the `documenter` updates it in
  the same PR.

## Non-goals

- Printing the comment in the PDF or the exports: `result-comments-in-report` and
  `result-comments-in-exports`.
- Discarding comments on a new analysis, a new upload or a removed polygon:
  `result-comments-lifecycle`.
- A comment per category or per layer; comments on the report page's polygon list; searching
  comment text with the table's search; sorting by comment.
- Keeping comments across a page reload, or anywhere on the server.
