## Why

The API's test suites read several web test fixtures that sit at the root of `apps/web/src/test/fixtures/`: `defaultUploadFields.json` (`apps/api/tests/modules/layers/fields_fixture.py:13`), `readerHeaderNames.json` and `geoReservedNames.json` (`apps/api/tests/modules/admin/test_fields.py`), `regressionResults.json` (`apps/api/tests/regression/pipeline.py:34`) and, with `accept-non-default-upload-fields`, `acceptanceUploadFields.json`. CI's change detection selects the API job only for `upload-templates/` and `upload-examples/` (`.github/workflows/ci.yml:73-74`), so a pull request that changes only one of those files skips the API test that would catch the drift. The `continuous-integration` spec also lists only `upload-templates/`, not `upload-examples/`, which `ci.yml` already has.

## What Changes

- `ci.yml`: one rule, `apps/web/src/test/fixtures/*`, selects both jobs, replacing the two rules for its subfolders.
- `continuous-integration` "Change detection decides which package jobs run" names `apps/web/src/test/fixtures/` and adds a scenario.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `continuous-integration`: "Change detection decides which package jobs run".

## Non-goals

- Any other CI change; job names (the required checks) stay the same.

## Impact

`.github/workflows/ci.yml`; `openspec/specs/continuous-integration/spec.md`, through this change's archive.
