## Why

Each report type asks for its own data, so choosing another report changes the upload fields. Files already re-read when the fields change (they compare the fields they were read with). A drawn farm is never checked again (`apps/web/src/utils/uploadSources.ts:603-615`, "A manual farm has no file to check"), so a farm drawn under one report would be sent under another without the data that report requires. The API would then refuse the whole list. The step must flag the drawn farm first, as it flags a file's row.

## What Changes

- A drawn farm remembers the fields it was checked with (`readWith`), like a file.
- When the fields change (another report, or another country), the step checks each drawn farm again against the new fields' mandatory data, with the manual form's own rules, without opening the form.
- A drawn farm that lacks data gets one problem per missing field. Its row reads "Con error" with the warning icon and tint. It can't be uploaded until the user edits or removes it.
- Saving it from the form clears its problems.
- No selector yet: the fields change only with the country until `report-types-web-upload`. A country change now re-checks drawn farms too, which is also correct.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `manual-farm-entry`: a drawn farm is checked again when the fields change.
- `farm-upload`: manual farms are re-checked instead of staying as they are, and a drawn farm that lacks data is marked like a row with missing data.

## Impact

- Web: `src/utils/uploadSources.ts`, `src/components/page/uploadData/useUploadSources.ts`, `src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts`, `src/locales/{es,en}/common.json`, and the tests that build a `ManualSource`.
- No API change.
