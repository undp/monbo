## Why

Every upload must carry a production date, a production quantity with its unit and a crop type, because they are `core` upload fields with fixed flags (`_CORE_REQUIRED` in `apps/api/app/modules/layers/fields.py:138-140`, `CoreFieldId` in `apps/api/app/models/fields.py:7-16`). Users who analyse non-deforestation categories (agricultural frontier, protected areas) don't have or need that data, and none of it feeds the analysis math (`apps/api/app/utils/farms.py:291-298` only copies it into `FarmData`). This change, the first of the `relax-upload-fields-*` batch, makes those fields configurable per country in the API and makes `documents` fixed.

## What Changes

- `productionDate`, `productionDateEnd`, `production` (quantity and unit) and `cropType` move from the `core` kind to the `builtin` kind: each country's `fields.json` may set their `enabled`, `required` and `in_report`. Their labels stay fixed (only `region` and `association` keep a label override). Their defaults keep today's behaviour: `productionDate`, `production` and `cropType` enabled, required and in the report; `productionDateEnd` enabled, optional and in the report. A bare stored entry (`{"id": "cropType"}`, as the admin writes for every field the first time) keeps those defaults, so no existing file changes meaning.
- `productionDateEnd` is effectively disabled (and not required, not in the report) whenever `productionDate` is disabled, whatever its stored flags. `PATCH /admin/fields/productionDateEnd` with `enabled: true` is refused with 400 while `productionDate` is disabled.
- `documents` becomes `core`: always enabled, never required, always in the report. Stored `enabled`, `required`, `in_report` and `label` keys on a `documents` entry are ignored, like any extra key on a core entry; the file is not invalidated. **Visible effect:** a country that had disabled, required or excluded documents gets them back as enabled, optional and in the report.
- **BREAKING (contract)**: `FarmData.cropType`, `production`, `productionQuantityUnit` and `productionPeriod` become nullable (null when the farm didn't declare them or the field is disabled); `InputFarmData.productionDate`, `productionQuantity`, `productionQuantityUnit` and `cropType` become optional. `CoreUploadField.id` and `BuiltinUploadField.id` change their enums. `openapi.json`, `schema.d.ts` and the two generated field fixtures (`defaultUploadFields.json`, `acceptanceUploadFields.json`) are regenerated in the same change.
- `POST /farms/parse` validates the four fields against the farm's country: a required one left empty is `field_required`; a disabled one's value is dropped; a quantity without its unit and an end date without a start date are `field_required`; a unit without a quantity is dropped. A country without `fields.json` gets the same farms as today (a blank required value now answers `field_required` instead of `invalid_production_date` / `invalid_production_quantity`, which the web never sends because it checks required data first).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `upload-fields`: field kinds (the four production fields become builtin, `documents` becomes core), the per-country file's rules for them, the default configuration's flags, the end-date dependency, the admin edit/enable/delete rules, the parse route's required checks and the drop of disabled values.
- `production-period`: the API's production period is optional and nullable, and follows the country's `productionDate` / `productionDateEnd` fields.

## Impact

- API: `apps/api/app/models/fields.py`, `apps/api/app/models/farms.py`, `apps/api/app/modules/layers/fields.py`, `apps/api/app/modules/admin/fields.py`, `apps/api/app/modules/farms/fields.py`, `apps/api/app/modules/farms/validations.py`.
- Contract artefacts: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` (`pnpm contracts`), `apps/web/src/test/fixtures/defaultUploadFields.json`, `apps/web/src/test/fixtures/acceptanceUploadFields.json`.
- The web stops type-checking until the later changes of the batch (`relax-upload-fields-admin-ui`, `-web-upload`, `-report`, `-tables-exports`) handle the nullable fields and the new kinds; only the final tree must be green.
- Unchanged: the analysis contract and math, usage events, the regression suite, the EUDR acceptance tests and the numeric baseline.

## Non-goals

- The web's template, readers, manual form, admin UI, report, tables and exports (later changes of this batch).
- A per-field `eudr` flag and per-country report types (later demo variants built on this branch).
- Editable labels for the four production fields.
- Any change to `id`, `producer`, `coordinates` or `area`.
