FT = fix tripwire (observe it red before the fix). Every path is under `apps/web/src/`.

## 1. Name the empty first sheet

- [x] 1.1 FT in `utils/uploadSources.test.ts`: an Excel with a blank first sheet and data on the second gives the new error, alone and joined to a geo file, in both languages. RG: an Excel with every sheet blank keeps "El archivo está vacío".
- [x] 1.2 Throw `EmptyFirstSheetError` in `utils/excel.ts`, map it in `utils/uploadSources.ts` and add `parseFileError.emptyFirstSheet` to both locales. 1.1 and the other upload tests green. Mutant: never take the first sheet alone for empty → red.
