## Why

CAMPOS-9 (undp/monbo#245) checks that the OpenSpec deltas of every unit of the per-country upload fields project (undp/monbo#236) landed in `openspec/specs/` and agree with each other. Every delta of the 27 archived changes dated 2026-12-09 and 2026-12-10 landed, but the main specs now contradict each other or the code in four places, and several requirements still describe the static templates and examples that D16 and D17 retired.

## What Changes

- `upload-fields` "Field kinds": the list's order governs the template and the Excel export columns; in the report and the GeoJSON export the core data, region and association keep a fixed place and only the custom fields follow it (as `category-report` and `results-export` already say, and as `apps/web/src/utils/report/farmFields.ts:58-78` does).
- `upload-fields` "Web loads the selected country's fields": drops "The web SHALL NOT keep its own copy of the default configuration", which contradicts the fallbacks that `manual-farm-entry`, `results-export` and `category-report` require while the fields are `null`.
- `layer-administration` "Admin UI": four navigation items, with «Campos» / "Fields" (`apps/web/src/components/reusable/Header/adminSections.ts:8-17`), and the fields page in the "Admin · {country}" eyebrow.
- `layer-storage`: the country folder MAY hold `fields.json`, written atomically under the same lock (`apps/api/app/modules/layers/store.py`, `update_fields`).
- `landing-page`, `farm-upload`, `results-export`, `production-period`: "static template" and "static example" become the default fixtures, the sample report comes from card 1's generated Excel example, and the end-date column's place is stated for the default configuration.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `upload-fields`: "Field kinds", "Web loads the selected country's fields".
- `layer-administration`: "Admin UI".
- `layer-storage`: "Configurable layer storage root", "Atomic index and metadata writes".
- `landing-page`: "Three step cards".
- `farm-upload`: "The Excel reader follows the country's fields", "The Excel examples are generated from the country's fields".
- `results-export`: "Excel exports follow the upload template".
- `production-period`: "The templates show the date format and the end-date column".

## Non-goals

- Code changes: in every item the code already does what the new text says.
- The "Purpose: TBD" of `upload-fields` and 16 older specs: a delta cannot change a Purpose, and the main specs are not edited by hand.
- Archived changes, which are immutable (one of them, `2026-12-09-report-upload-fields`, carries a stale `category-report` delta that the main spec correctly did not apply).
- The CI path rule and the GeoJSON `production` round trip, which have their own changes.

## Impact

`openspec/specs/{upload-fields,layer-administration,layer-storage,landing-page,farm-upload,results-export,production-period}/spec.md`, through this change's archive.
