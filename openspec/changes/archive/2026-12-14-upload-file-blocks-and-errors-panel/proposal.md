## Why

The design review of 10 Dec 2026 (stage 1 upload, findings C2, C3, C4 and C7) found that the upload
list doesn't show what happens to a file with errors. "Ver errores" re-opens the error notices
instead of a detail. The rows of a rejected file look like any other. Every row repeats its file's
name in Origen, under a header that already names the file. A missing column says to download the
template "from the upload step", which is where the user already is. Change 1
(`upload-file-state-and-error-summary`) left one summary notice per file and computes each row's
state and each problem's line. This change draws them in the list.

## What Changes

- The list becomes one **block per file**, in the order the files were added: the file's header
  (name, farms or first problem, actions), its errors panel and a table of its own rows. Drawn
  farms get one block, "Dibujo", after the files. Before, all file notices were stacked above one
  table of every row.
- **"Ver errores (N)"** opens and closes the file's **errors panel** inside its block, and never
  opens notices. The panel has one line per problem, using the existing message, which already
  names the row and, when the reader knows them, the column, the value and the fix. The file's own
  problems come first, then each row's in order, up to 100 lines plus "Y N problemas más".
- The **Origen** column leaves the upload list (the results keep it). Its place goes to **Estado**:
  "Válida", "Con error" or "Excluida". A row with an error keeps its icon and tooltip and gets a
  tint (the warning or error background). The rows of a file that can't be uploaded read
  "Excluida", in the muted text colour.
- A **missing column** reads "Falta la columna obligatoria «X»." with an inline **"Descargar
  plantilla"** that downloads the selected country's generated template (method 3's variant for an
  Excel joined to a geo file), in the file's header and in its errors panel. Before, it said to
  download it "desde el paso de carga".
- A file's non-blocking notices (a farm on the template's example row 3) show in its block, in the
  warning colour.
- `useUploadSources` no longer exposes `notifyErrors`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: "The upload is a list of farms from several sources" (blocks per file, the Estado
  column instead of Origen); "The list summarizes what will be uploaded" (the block header, the
  errors panel, the notices); "Messages say what to do" (a missing column offers the template);
  "Each farm keeps its origin" (Origen only in the results); "Rows with problems are marked in the
  list" (the tint and the state); "Deleting a row drops its problems" (the block stays, its error
  goes).

## Impact

- Web only: `components/page/uploadData/{FarmsUploadStep,FileNotice,FarmRowsTable,useUploadSources}.tsx/ts`,
  new `SourceBlock.tsx` and `UploadErrorsPanel.tsx`, `locales/{es,en}/common.json`, and their tests
  (plus the tests that quote the missing-column text).
- No API, contract or PDF change. Both upload pages render `FarmsUploadStep`, so both get it.
