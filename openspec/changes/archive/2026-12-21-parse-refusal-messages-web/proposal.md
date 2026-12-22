## Why

When `POST /farms/parse` refuses the farms, both upload pages show only "No se pudieron procesar los datos de las parcelas" (`apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx:191-195`, `apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx:104-108`), because `generateFarmsData` throws a bare `Error("Error on parse farms")` and drops the response (`apps/web/src/api/farms.ts:23-25`). With change `parse-refusal-codes-api` the API answers a coded refusal; the user must be told which farm failed and why.

## What Changes

- `generateFarmsData` reads a refused response's `detail` and throws a `ParseFarmsRequestError` carrying the `ParseRefusal` (code, message, params), as `importGeoFile` already does with `GeoImportRequestError` (`apps/web/src/api/farms.ts:30-58`).
- A helper turns a refusal into a translated message by its code and params; both upload pages show it in the error snackbar instead of the generic text. Anything that isn't a coded refusal (network error, 5xx, 422) keeps the generic message.
- One i18n key per refusal code in `locales/{es,en}/common.json` (`parseRefusals.*`), naming the farm and saying how to fix it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: a refused upload says which farm failed and why.

## Non-goals

- Marking the refused farm's row in the upload list, or mapping the farm ID back to its file and row.
- Showing the English `message` to users.
- Changing the API (previous change).

## Impact

- `apps/web/src/api/farms.ts`, `apps/web/src/interfaces/Farm.ts`, new `apps/web/src/utils/parseRefusalMessage.ts`, the two upload page contents, `apps/web/src/locales/{es,en}/common.json`, and tests beside them.
