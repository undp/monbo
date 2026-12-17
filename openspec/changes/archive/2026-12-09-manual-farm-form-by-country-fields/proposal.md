## Why

The drawing modal's fields are fixed in code: the mandatory list
(`apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts:41-47`), the
validation (`:154-227`) and the inputs (`ManualFarmFields.tsx:89-237`). A country that requires
a custom field or `region` can't fill it in a drawn farm, which `POST /farms/parse` then rejects
(CAMPOS-2), and a drawn farm never carries `attributes`. This is the manual half of CAMPOS-5
(undp/monbo#236, sub-issue undp/monbo#241).

## What Changes

- The modal's fields come from the selected country's upload fields, in their order:
  - core fields keep their inputs, labels and mandatory flags (D14); the end date stays under
    the start date and a point's area stays last in the mandatory section;
  - `region` and `association` use the country's label, are hidden when disabled, and are
    mandatory when required; `documents` is hidden when disabled and, when required, needs at
    least one document with its link;
  - each enabled custom field gets the control of its type — text, number (decimal keyboard),
    date (date input) or link (URL keyboard) — and its label in the page's language.
- Mandatory fields (core plus the required configurable ones) go in the "Datos de producción"
  section and the rest in "Opcionales", each in the country's order.
- The validation checks the configurable fields with the Excel reader's rules
  (`readCustomValue`) and puts custom values in the row's `attributes` (numbers parsed in the
  page's locale, as the quantity is). The footer's "missing data" line lists the configurable
  mandatory fields too.
- Editing a manual farm loads its `attributes` and keeps them on save.
- Without the country's fields (loading or failed), the modal shows today's fields.

## Non-goals

- The geo reader (`read-geo-files-by-country-fields`), the Excel template and reader (CAMPOS-4),
  the exports, details and report.
- Re-checking a listed manual farm when the country or its fields change: `POST /farms/parse`
  validates every farm on upload.
- New controls for core fields (unit select, crop suggestions stay as they are).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `manual-farm-entry`: "A farm can be added manually" (fields and mandatory flags from the
  country's config, typed custom controls) and "Manual farms can be edited before the upload"
  (keeps `attributes`).

## Impact

- Web only: `components/page/uploadData/manualFarm/{ManualFarmModalForm.ts, useManualFarmForm.ts,
  ManualFarmFields.tsx, ManualFarmModal.tsx}`, `locales/{es,en}/manualFarm.json`, tests.
- Uses `readCustomValue` from `utils/fieldValues.ts` (moved there by the first change).
- No API or contract change.
