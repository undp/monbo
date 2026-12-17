## Context

- The texts come only from i18n: `results.comment.*` and `uploadDataPage.discardComments.*` (`apps/web/src/locales/es/territorialAnalysis.json:15-18`, `:86-100`), `removeFarm.commentDiscarded` (`polygonValidation.json:40`), `farmSheet.comment` (`reportGeneration.json:107`) and `layerResults.commentHeader` (`common.json:354`), with the same keys in `en/`.
- The downloads take their name from `common:layerResults:commentHeader` (`apps/web/src/utils/resultsExport.ts:273`, `apps/web/src/utils/geojson.ts:159`), and the PDF from `reportGeneration:farmSheet:comment` (`apps/web/src/utils/report/sections.tsx:697`).
- The API reserves the two names in `RESULT_COMMENT_HEADERS` (`apps/api/app/modules/admin/fields.py:132`), read by `_geo_name_owners` (`:229`). `geoReservedNames.json:90-92` mirrors them: `apps/api/tests/modules/admin/test_fields.py:920` checks the API against it and `apps/web/src/utils/geojson.test.ts:335` checks the web.

## Goals / Non-Goals

**Goals:** one name for the text, in both languages, in everything a user reads or downloads.

**Non-Goals:** those of proposal.md.

**Size.** The change edits 11 source files; the rest are tests that assert the old text. It goes over the 15-file guideline and isn't split: half a rename would leave two names for one thing, and the API's and the web's copies of the reserved names must change together.

## Decisions

### D1. The exact copy

| Key | es | en |
|---|---|---|
| `common` `layerResults.commentHeader` | Justificación | Justification |
| `reportGeneration` `farmSheet.comment` | Justificación | Justification |
| `polygonValidation` `removeFarm.commentDiscarded` | También se descarta su justificación. | Its justification is discarded too. |
| `territorialAnalysis` `discardComments.title` | Se descartarán las justificaciones | Justifications will be discarded |
| `discardComments.description_one` | Hay {{count}} polígono con justificación. Un análisis nuevo cambia los resultados que explica, así que se borrará. | {{count}} polygon has a justification. A new analysis changes the results it explains, so it will be deleted. |
| `discardComments.description_other` | Hay {{count}} polígonos con justificación. Un análisis nuevo cambia los resultados que explican, así que se borrarán. | {{count}} polygons have a justification. A new analysis changes the results they explain, so they will be deleted. |
| `results.comment.column`, `.fieldLabel` | Justificación | Justification |
| `results.comment.addLabel` | Agregar justificación al polígono {{id}} | Add a justification to polygon {{id}} |
| `results.comment.editLabel` | Editar justificación del polígono {{id}} | Edit the justification of polygon {{id}} |
| `results.comment.withComment` / `.withoutComment` | Con justificación / Sin justificación | With justification / Without justification |
| `results.comment.modalTitle` | Justificación · Polígono {{id}} | Justification · Polygon {{id}} |
| `results.comment.placeholder` | Escribe aquí tu justificación | Write your justification here |
| `results.comment.helper` | Explica o da contexto al resultado. | Explain or give context to the result. |
| `results.comment.delete` | Eliminar justificación | Delete justification |

`+ Agregar`, the modal's subtitle, the counter, "Cancelar" and "Guardar" don't change. "justifican" becomes "explican" so the warning doesn't repeat the word.

### D2. The old names are freed, not kept

`RESULT_COMMENT_HEADERS` becomes `("Justificación", "Justification")`. Rejected: reserving both pairs, so that a file downloaded before this change and uploaded to a country with a new field called "Comentario" doesn't read the old text as that field. The user rejected it. The case needs an old download, a new field with that exact name and that file uploaded again, and what it would read is the user's own text.

A custom field's key has at most 10 characters (`fields.py:52`, `:152`) and "justificación" has 13, so no generated key can equal a reserved name any more. "Comentarios" gets `comentario` and "Justificaciones" gets `justificac`. The tests about a field labelled almost like the header use the second one.

### D3. A test keeps the old name out

`locales.test.ts` already fails on a forbidden word in a Spanish locale. It gets one more check: no value in the four files says "comentario" (es) or "comment" (en). Other locale files aren't checked.

## Hazards

| File | Known failure |
|---|---|
| `locales/*` | A key in one language only fails `locales.test.ts`. No key is added or removed here. |
| `fields.py`, `geoReservedNames.json` | The two copies must match or CI fails on one app (`test_fields.py:920`, `geojson.test.ts:335`). |
| `resultsExport.ts`, `geojson.ts` | No known hazard: not edited. |

API contract: N/A, the 400 for a reserved label keeps its shape; only the name in `params.name` changes. Data shape: N/A. Signals: none.

## Risks / Trade-offs

- A spreadsheet or script that reads the "Comentario" column by name stops finding it → the changelog of the next release says so.
