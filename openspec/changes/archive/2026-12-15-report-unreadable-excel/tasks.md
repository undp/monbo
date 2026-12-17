FT = fix tripwire (observe it red before the fix). RG = regression guard. Every path is under
`apps/web/src/`.

## 1. Report an Excel that can't be read

Files: apps/web/src/utils/excel.ts, apps/web/src/utils/uploadSources.ts, apps/web/src/utils/uploadSources.test.ts, apps/web/src/components/page/uploadData/useUploadSources.test.tsx, apps/web/src/locales/*/common.json

- [x] 1.1 FT in `uploadSources.test.ts`, with `readFileSource` and `attachExcel`: a truncated .xlsx gives the unreadable error; a blank sheet, one with only spaces and a 0-byte file give the empty error; none has rows, is uploadable, offers a template or counts as "without coordinates"; the geo file keeps its features. `rereadSources` gives the same error. RG: a template with only its header rows has no error, and a sheet with only a title reports the missing columns.
- [x] 1.2 FT in `useUploadSources.test.tsx`, with the real reader: adding a damaged Excel and a blank one lists both with their error, opens one notice for each and ends with `reading` false.
- [x] 1.3 Implement D1 to D3 and the texts. 1.1, 1.2 and the other upload tests green. Mutant: drop the `reject` of D1 → red.
