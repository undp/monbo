## Why

Two upload bugs found while writing the QA plan of the upload fields (#236):

1. **A blank example row loses a farm.** The Excel reader skips empty rows first and then drops the first row it has left, assuming it is the example row 3. When row 3 is empty, the farm in row 4 is dropped instead, silently, and every row number in the messages is off by one. When someone deletes the example row so their first farm moves up to row 3, that farm is also dropped without a word.
2. **A repeated ID inside one file gives a generic error.** The list only checks IDs across sources. Two rows of the same Excel (or two features of the same geo file) with one ID are listed as fine, and pressing upload shows only «No se pudieron procesar los datos de las fincas», because the API rejects the batch.

## What Changes

- The Excel reader drops row 3 by its position, whatever it holds, and numbers every message by the farm's real row.
- When row 3 looks like a farm (its production date is a valid date, which the template's example never is), reading the file shows a warning: «La fila 3 es la del ejemplo y no se lee. Si es una finca, muévela a la fila 4 o más abajo.» It doesn't block the file.
- A listed Excel with coordinates, or a listed geo file without an attached Excel, marks each row whose ID repeats another listed row of the same file, with «El ID {{id}} se repite en el Excel (filas {{rows}})» or «El ID {{id}} se repite en el archivo geográfico (elementos {{features}})». The file can't be uploaded while it has one; removing one of the rows clears the mark of the others.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: two added requirements, «The Excel's example row is dropped by position» and «A repeated ID inside one file is marked on its rows».

## Impact

- Web only: `apps/web/src/utils/excel.ts`, `apps/web/src/utils/uploadSources.ts`, `apps/web/src/components/page/uploadData/useUploadSources.ts`, `apps/web/src/locales/{es,en}/common.json`, and their tests.
- No API or contract change.

## Non-goals

- The option 3 join (geo file + Excel) already checks repeated IDs on both sides: unchanged.
- IDs repeated across sources keep today's check at upload.
- The API's own check of repeated IDs in `/farms/parse` stays, as a backstop.
- No change to which rows count as empty.
