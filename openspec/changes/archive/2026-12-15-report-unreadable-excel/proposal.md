## Why

Two kinds of Excel leave the upload step without an answer. A damaged one (cut in half, or protected
with a password) stays on "Leyendo…" for good: SheetJS throws inside `reader.onload`, so the promise
of `readExcel` never settles (`apps/web/src/utils/excel.ts:247`), and the step's button stays off. A
blank one disappears without a message: reading its missing header row throws, and nothing catches
it. The user can't tell what is wrong or that it is the file. Both were found while building the
tester pack for `dev`.

## What Changes

- A file the Excel reader can't open is listed with the error "No se pudo leer el archivo. Revisa que
  sea un Excel (.xlsx o .xls) válido y sin contraseña".
- An Excel with nothing written in it is listed with "El archivo está vacío", the text a geo file
  already uses.
- Both work for the Excel template and for the production Excel joined to a geo file, which keeps its
  geo file so the user can attach another Excel.

## Non-goals

- Telling a damaged file from a password-protected one, or repairing either.
- Files SheetJS opens as text (a .txt renamed to .xlsx): they keep reporting the missing columns.
- The geo files, whose errors come from the API, and the API itself.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: what the step says about an Excel it can't read.

## Impact

Web only: `utils/excel.ts`, `utils/uploadSources.ts`, two texts per language in `common.json`, tests.
