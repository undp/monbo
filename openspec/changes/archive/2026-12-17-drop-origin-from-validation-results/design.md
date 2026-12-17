## Context

Paths are under `apps/web/src/`. The column is built in `components/page/polygonsValidation/ValidationResultsTable.tsx:369-394` from `originText` (`:202-212`), the only reader of `farm.origin` in the web. Its texts are `results.columns.origin` and `results.drawn` in `polygonValidation.json:94` and `:102`.

## Goals / Non-Goals

**Goals:** the results table without the column, and no text or helper left without a use.

**Non-Goals:** those of proposal.md.

## Decisions

Remove the column, `originText`, and the keys `results.columns.origin` and `results.drawn` in both languages. `EMPTY_CELL` goes too: only this column uses it (`:386`), since an unknown area gets its "—" from `formatArea`. The comment over `NARROW` (`:54-55`) stops naming the origin. `common:farmsUpload.table.drawn` is another key, used by the upload list, and stays.

The upload keeps sending `origin` (`utils/uploadSources.ts:824`) and the API keeps returning it.

Rejected: hiding the column only for a single file. The table would have two shapes, and the user asked for it gone.

## Hazards

| File | Known failure |
|---|---|
| `ValidationResultsTable.tsx` | None known. A stored filter or sort can't point at the missing column: both live in the component's state and start empty. |
| `polygonValidation.json` | A key removed in one language only fails `locales.test.ts`. |

API contract: N/A, unchanged. Data shape: N/A. Signals: none.

## Risks / Trade-offs

- With several files, the results no longer say which one to correct → "Agregar más polígonos" and "Corregir y volver a subir" go back to the upload list, with one block per file.
