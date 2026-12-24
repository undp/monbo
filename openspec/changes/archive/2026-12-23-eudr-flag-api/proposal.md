## Why

A country's admin decides which upload fields exist and which are required (`upload-fields`), but nothing says which data the EUDR due diligence needs. Clients who upload without production data (allowed since `relax-upload-fields-*`) get no hint that a farm lacks what the EUDR statement asks for. This change, the first of the `eudr-flag-*` batch (variant A of the client demo, stacked on draft PR #315), adds a per-field "needed for the EUDR" flag to the API and the contract. Later changes mark the template, the manual form and the geo help, warn in the upload step and let the admin edit it.

## What Changes

- Every upload field gets an effective boolean `eudr` ("needed for the EUDR"). It only informs: it never makes a field required and `POST /farms/parse` ignores it.
- **Core fields:** `eudr` is fixed in code. It is `true` for `producer` and `coordinates`, `false` for `id`, `area` and `documents`. A stored `eudr` key on a core entry is ignored, like any other key.
- **Builtin and custom fields:** `fields.json` may set `eudr` (strict bool). A missing key takes the field's default: `true` for `productionDate`, `production` and `cropType`, `false` for `productionDateEnd`, `region`, `association` and every custom field. So a bare `{"id": "cropType"}` (as the admin writes) is marked for the EUDR. A non-bool `eudr` makes the file invalid (all-or-nothing, as for the other flags).
- **Effective value:** a disabled field has `eudr: false`, like `required` and `inReport`. While `productionDate` is disabled, `productionDateEnd` also has `eudr: false`.
- **Contract (`GET /fields`, `GET /admin/fields` and every admin route that returns a field):** each `CoreUploadField`, `BuiltinUploadField` and `CustomUploadField` carries `eudr: boolean`, required in the OpenAPI. `PUT /admin/fields/{key}` accepts `eudr` in the partial update (omitted keeps it; `null` is 422; a core field is still 400). `openapi.json`, `schema.d.ts` and the two generated web field fixtures are regenerated in this change.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `upload-fields`: the per-country file and the field routes gain the `eudr` flag (stored, defaults, effective value, admin edit).

## Impact

- API: `apps/api/app/models/fields.py`, `apps/api/app/modules/layers/fields.py`, `apps/api/app/modules/maps/helpers.py`, `apps/api/app/modules/admin/models.py`, `apps/api/app/modules/admin/fields.py`.
- Generated artefacts: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` (`pnpm contracts`), `apps/web/src/test/fixtures/defaultUploadFields.json`, `apps/web/src/test/fixtures/acceptanceUploadFields.json`.
- Tests: `apps/api/tests/modules/layers/test_fields.py`, `apps/api/tests/modules/admin/test_fields.py`, `apps/api/tests/modules/farms/test_parse_fields.py`.
- The web stops type-checking until `eudr-flag-web-types` adds `eudr` to the web's `UploadField` literals; only the final tree must be green.
- Unchanged: `POST /farms/parse` and its refusals, the analysis, the report, the exports, usage events, the regression suite, the EUDR acceptance tests and the numeric baseline.

## Non-goals

- Any web behaviour: the template, the banner, the form and help marks and the admin UI are the later `eudr-flag-*` changes.
- Making an EUDR field required, or blocking an upload or a report on it.
- Report types, the PDF report and usage events (variant B and out of scope).
- An `eudr` flag that the admin can change on a core field.
