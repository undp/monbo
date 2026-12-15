## Why

After `download-country-template`, no screen offers the static templates in `apps/web/public/files/m1-upload-file-template{,-geo}-{es,en}.xlsx`, but `public/` still serves them, so anyone with the URL gets a template that may be wrong for their country. The user decided on 2026-12-09 that they stop being the template people download. They remain useful as the frozen default template: the web's parity test compares the generated default against them, and the API's regression suite checks that `regression_farms.xlsx` still has the template's header rows (`apps/api/tests/regression/test_regression.py:39-43` and `:62-71`). CAMPOS-4 of undp/monbo#236 (undp/monbo#240), third change.

## What Changes

- The four templates move to `apps/web/src/test/fixtures/upload-templates/`, which isn't served. They are test fixtures only.
- Every reader points there: the web tests, the API's regression suite and `apps/web/scripts/generate-upload-examples.py`, which builds option 3's template and the example files from the main one.
- `getUploadFileTemplatePath`, `getGeoUploadTemplatePath` and `loadTemplateHeaders` leave `apps/web/src/utils/excel.ts`: nothing calls them after the first two changes.
- CI change detection runs the API job when the fixtures change, as it did for `public/files/`.
- `CLAUDE.md`'s sentence on the upload templates in `public/files/` is updated.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `frontend-unit-tests`: the upload template tests read the fixtures, and check that `public/files/` serves no template.
- `continuous-integration`: the fixtures' folder selects both package jobs.

## Non-goals

- Changing the templates' content.
- The example files in `public/files/examples/`, which stay served.

## Impact

- `git mv` of four binary files (they are plain blobs today, not LFS: `.gitattributes` doesn't list `public/files`).
- Web tests that read the templates, `apps/web/src/test/files.ts`, `apps/web/src/utils/excel.ts`.
- `apps/api/tests/regression/test_regression.py`, `apps/web/scripts/generate-upload-examples.py`, `.github/workflows/ci.yml`, `CLAUDE.md`, `apps/web/README.md`.
