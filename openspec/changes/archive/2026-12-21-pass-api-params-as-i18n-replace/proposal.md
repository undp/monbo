## Why

In #304, a refusal param named `lng` was spread into the options of i18next's `t` and taken as the language option, which threw (`lng?.toLowerCase is not a function`) and left the upload page stuck in loading. `parseRefusalMessage` now passes the API's params through `replace` (`apps/web/src/utils/parseRefusalMessage.ts:44-56`). Four other places still spread API params straight into `t`'s options:

- `fieldRefusalMessage` (`apps/web/src/components/page/admin/fieldRefusals.ts:29-44`), the admin field routes' refusals;
- `geoIssueText` (`apps/web/src/utils/geoFile.ts:107-117`), the `/farms/import` issues;
- `issueText` (`apps/web/src/components/page/admin/RasterUploadSection.tsx:63-73`), the raster ingestion issues;
- the resolution issues of `AdminLayerEditorPageContent` (`apps/web/src/components/page/admin/AdminLayerEditorPageContent.tsx:165`).

No param collides with an i18next option today, but the API owns those names: a future param called `lng`, `ns`, `context`, `defaultValue` or `returnObjects` would break or silently change the text.

## What Changes

- One helper, `apiParamsOptions(params, rename?)` in `apps/web/src/utils/apiParams.ts`, returns `{ replace: <params, renamed>, count?: number }`: the params go only into `replace`, and `count` is also passed as an option so plurals keep working.
- `parseRefusalMessage` and the four call sites use it. Each keeps its own extras (`defaultValue`, `feature`, joining arrays, `AS_TEXT` / `escapeValue: false`).
- No visible text changes.

## Capabilities

### New Capabilities

### Modified Capabilities

- `interface-copy`: texts built from API params interpolate them as values, never as i18next options.

## Impact

Web only: the helper and its test, `parseRefusalMessage.ts`, `fieldRefusals.ts`, `geoFile.ts`, `RasterUploadSection.tsx`, `AdminLayerEditorPageContent.tsx`, and their tests. No API, contract or locale change.
