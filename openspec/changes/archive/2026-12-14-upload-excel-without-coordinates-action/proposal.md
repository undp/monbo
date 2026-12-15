## Why

On method 1 ("Plantilla Excel"), an Excel whose coordinate columns are empty is not listed and opens a long error notice that stays until the user closes it (`apps/web/src/components/page/uploadData/useUploadSources.ts:132-139`, `apps/web/src/utils/uploadSources.ts:133-149`, `apps/web/src/locales/es/common.json:201`). The notice tells the user to go to "Archivo geográfico + Excel" and drop the same file again, but nothing on the page helps them do it. Such an Excel is almost always the production data of method 3, so the step can take it there in one click.

This change joins the batch of PR #282 (`upload-file-state-and-error-summary`, `upload-file-blocks-and-errors-panel`, `upload-drop-feedback-and-remove-all-confirm`), whose drop summary line it sits next to.

## What Changes

- An Excel without coordinates dropped on method 1 is still not listed.
- Under method 1's drop zone, one warning line per such file reads "⚠ fincas.xlsx no tiene coordenadas." with a button "Usarlo en «Archivo geográfico + Excel»" ("Use it in “Geo file + Excel”").
- The button selects method 3 and puts that Excel in its Excel zone, where it waits for the geo file with the existing "Falta el archivo geográfico…" text. If method 3 already has its geo file, the pair is listed at once, as when both files are dropped there.
- The line belongs to method 1's last drop: the next drop on method 1 replaces it, the button removes its own line, and it shows only while method 1 is selected.
- The notice becomes short and closes by itself after 6 seconds: "fincas.xlsx no tiene coordenadas" ("fincas.xlsx has no coordinates"), as the "N errores en fincas.xlsx" summary does. It names the file. The old long message is replaced.
- `useUploadSources().addExcelFiles` resolves to `{ added, withoutCoordinates }`, the listed keys and the files it left out. `addGeoFiles` and `addGeoFileWithExcel` keep resolving to the listed keys.
- New and changed texts in `es` and `en`.

## Non-goals

- No automatic move to method 3 without the user's click, and no reading of the Excel's IDs against anything before a geo file is there.
- No change to method 3's join, its Excel-with-coordinates rejection, or its texts.
- No change to an Excel that has coordinates in some rows only: it is listed, as today, with the row errors.
- No change for methods 2 and 4, for the analysis stage's own flow beyond the shared upload step, or for the API.
- No line for files rejected by type (a KMZ on method 1): they keep their existing notice.
- No `docs/` edits in this change's tasks: the `documenter` updates `docs/architecture.md:223` once the batch is settled.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: an Excel without coordinates on method 1 gets a warning line with a button that takes it to method 3, and a short notice that closes by itself; the requirements that describe the long sticky message, the rejection pointing to method 3, the whole-file problem and the drop summary are updated to match.
- `interface-style`: the exception for error notices that close by themselves names the without-coordinates notice next to the upload step's error summary.

## Impact

- Web only: `apps/web/src/components/page/uploadData/useUploadSources.ts`, `FarmsUploadStep.tsx`, `apps/web/src/utils/uploadSources.ts`, both `common.json` locales, and their tests.
- No API, contract, environment variable or infrastructure change.
