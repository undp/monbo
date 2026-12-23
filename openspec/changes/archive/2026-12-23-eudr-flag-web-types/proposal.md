## Why

`eudr-flag-api` adds a required `eudr` to every `UploadField` of the generated contract. The web's hand-built `UploadField` literals (the manual form's fallback and several test builders) stop type-checking, and the web has no single place that answers "which fields are marked for the EUDR", with a fallback while a country's fields are `null`. This change, the second of the `eudr-flag-*` batch, adds that place and makes the web compile again, before the template, the form, the help, the banner and the admin use it.

## What Changes

- `utils/uploadFields.ts` gains `DEFAULT_EUDR_FIELD_IDS` (the default configuration's EUDR fields: `producer`, `coordinates`, `productionDate`, `production`, `cropType`) and `eudrFieldIds(fields)`: the ids whose effective `eudr` is true, or `DEFAULT_EUDR_FIELD_IDS` while the fields are `null`.
- A web parity test pins `DEFAULT_EUDR_FIELD_IDS` to the API's default fixture (`defaultUploadFields.json`), as the template constants already are.
- The manual form's `DEFAULT_FORM_FIELDS` and every test builder that types an `UploadField` literal get `eudr`. No behaviour changes.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `upload-fields`: a web parity test ties the web's EUDR fallback to the API's default configuration.

## Impact

- Web code: `apps/web/src/utils/uploadFields.ts`, `apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts` (literals only).
- Web tests: `apps/web/src/utils/uploadFields.test.ts`, `apps/web/src/test/factories.ts` and the test builders that `tsc` flags (listed in `tasks.md`).
- Nothing visible changes; the later changes use the helper.

## Non-goals

- Any visible mark or warning (later changes of the batch).
- Reading `eudr` anywhere else than the helper.
