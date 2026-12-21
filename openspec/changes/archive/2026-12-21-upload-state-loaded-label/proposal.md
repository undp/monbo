## Why

The list of polygons and points to upload labels a row that can be uploaded "Válida" ("Valid"). Users read it as "it already passed the validation", but nothing has been validated yet: the geometry and the deforestation checks run only after the user presses the step's button. The same word appears in the method card and drop-zone summary when a file has errors ("3 de 5 válidas").

## What Changes

- The Estado column's state for an uploadable row reads «Cargada» / "Loaded", in the same green it uses today (`FLOW_COLORS.ok`).
- The summary of a method card and of a drop with errors reads «V de N sin errores» / "V of N without errors" instead of «V de N válidas» / "V of N valid".
- Only texts change: the states, their colours and which rows get each state stay the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: "Each way to upload has its own card", "Rows with problems are marked in the list" and "A drop shows what it added" use the new words.

## Non-goals

- The validation results table (stage 1 results), whose "valid" means the validation ran.
- Renaming the i18n keys (`states.valid`, `validOfLoaded`): only their texts change.

## Impact

- `apps/web/src/locales/{es,en}/common.json` (`farmsUpload.table.states.valid`, `farmsUpload.validOfLoaded_*`).
- Tests that read the old texts: `apps/web/src/components/page/uploadData/FarmRowsTable.test.tsx`, `SourceBlock.test.tsx`, `FarmsUploadStep.test.tsx`, `MethodButton.test.tsx` (and any other `grep` finds).
