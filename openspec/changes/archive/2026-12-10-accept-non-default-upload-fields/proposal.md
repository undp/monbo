## Why

Every unit of the per-country upload fields project (undp/monbo#236, CAMPOS-1 to CAMPOS-11) tested its own part, and the ten EUDR acceptance cases only ever ran with the default configuration. Nothing yet runs those ten farms through `POST /farms/parse` and the PDF report with a country whose configuration differs from the default, so a regression where a configured field leaks into, or hides, a core value of a case would go unnoticed. CAMPOS-9 (undp/monbo#245) closes the project with that acceptance check.

## What Changes

- A shared acceptance configuration for Colombia, stored as a `fields.json` fixture: a new required text field «Certificación RFA» (`cert_rfa`, in the report) and the base field `region` disabled.
- API acceptance: the ten regression farms posted to `POST /farms/parse` under that configuration are rejected while they lack `cert_rfa`, naming the farm and the field; with it, they parse with `region` dropped, `attributes` carrying the value, and every other value identical to the default configuration's parse (so F04's declared and F05's assumed 4 ha keep their meaning).
- Web acceptance: the report of the ten farms rendered with the same configuration (as `GET /fields` answers it) keeps each farm's Deforestación card, country alert and area line, leaves F10 out, prints «Certificación RFA» on each sheet and no region.
- The web reads the configuration from a fixture that an API test keeps equal to what `GET /fields` answers for the stored file, like `defaultUploadFields.json`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `eudr-acceptance`: a new requirement for the ten farms under a non-default upload configuration.

## Non-goals

- Changing the meaning, the expected results or the fixtures of the ten EUDR cases, or regenerating `expected_results.json`, `regressionResults.json` or the numeric baseline.
- Running the analysis (`POST /layer_analysis/analyze`) under the configuration: the analysis reads only geometries, never the upload fields.
- Any production code change: this change only adds tests and fixtures.
- The end-to-end check on the `dev` environment, which runs after the integration PR `feat/upload-fields` → `dev`.

## Impact

- `apps/api/tests/regression/`: a new fixture, a fixture module and a test file.
- `apps/web/src/test/fixtures/`: a new fixture; `apps/web/src/utils/reportAcceptance.test.tsx`: a new describe block and an optional parameter of its local `render`.
- `openspec/specs/eudr-acceptance/spec.md`, through this change's archive.
