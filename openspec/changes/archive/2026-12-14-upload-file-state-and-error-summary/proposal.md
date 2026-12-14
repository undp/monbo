## Why

The design review of 10 Dec 2026 (stage 1 upload, findings C2 and C3) found that a file with errors
fills the screen with notifications: one per error (up to 5, plus a count), errors and warnings that
never close, more of the same on every re-read after a country change, and the same stack again from
"Ver errores". It also found that the method card says "5 cargados" in green for a file whose farms
are all rejected, while the list says "0 parcelas · 1 fuente con problemas". The upload keeps its
all-or-nothing rule per file (a file with any error contributes no farm), so the screen must say that
plainly instead of drowning it in notices.

This is the first of three changes for that review. It sets the state the next two draw: what a row
of a rejected file is, which problems offer the template, how many farms of each method are valid,
and the one notice a file gets.

## What Changes

- Adding a file (or attaching an Excel to a geo file) with errors opens **one** error notice, "N
  errores en <archivo>", which closes by itself after 6 seconds. No notice per error any more.
- Reading the listed files again after a country change opens no notice: the file's state and the
  footer's reason show it.
- A file's non-blocking notices (the template's example row 3 holding a farm) stop being warning
  notices. Change 2 (`upload-file-blocks-and-errors-panel`) shows them in the file's block.
- An Excel without coordinates dropped on method 1, which is not listed, keeps its error notice with
  its message, which stays until closed: there is no block to show it.
- The notice provider accepts an `autoClose` option, so an error notice can close by itself.
- The method card's pill counts only the farms of files that can be uploaded: "5 cargadas" in green
  when they all can, "0 de 5 válidas" in the warning colour when a file of that method is rejected.
  The Spanish pill is feminine, after "parcela" (#278); English reads "5 loaded" and "0 of 5 valid".
- New state helpers in `utils/uploadSources.ts`: each listed row's state (valid, with error,
  excluded), each source's problem lines (one per problem, the file's first, marking the ones that
  are a missing column), and the listed and valid counts of a set of sources.
- The submit path's notices (an ID in two sources, on "Validar polígonos") stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: "Upload errors are summarized" and "Upload errors name their source" (one summary
  notice per file added, none on a re-read, the cap of 5 only on the submit path); "Each way to
  upload has its own card" (the pill counts valid farms and turns to a warning).
- `interface-style`: "Notices close on their own and stay clear of the footer" (an error that only
  summarizes what the page already shows closes by itself).

## Impact

- Web only: `apps/web/src/utils/uploadSources.ts`, `components/page/uploadData/useUploadSources.ts`,
  `context/SnackbarContext.tsx`, `components/page/uploadData/MethodButton.tsx`,
  `components/page/uploadData/FarmsUploadStep.tsx`, `locales/{es,en}/common.json`, and their tests.
- No API, contract, `openapi.json` or `schema.d.ts` change. No PDF change.
- Both upload pages (stage 1 and stage 2) render `FarmsUploadStep`, so both get it.
