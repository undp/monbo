## Why

The template marks the EUDR columns (`eudr-flag-template-banner`), but two other ways to load farms describe the data too: the manual farm form (drawing on the map) and the help panel of the geo file method. If they don't show the same mark, a user who draws farms or prepares a GeoJSON never learns which data the EUDR needs. This change, the fourth of the `eudr-flag-*` batch, shows the same "EUDR" mark there.

## What Changes

- A small reusable "EUDR" mark (`components/reusable/EudrMark.tsx`): bold 12 px `onLeafLight` text on `leafLight`, the colors of the template's EUDR headers.
- **Manual form:** the label of each field marked for the EUDR ends with the mark (producer always; production date and end date, quantity and unit, crop type, region, association and custom fields when marked; never the ID, a point's area or the documents), and a line under the form explains it. Sections and required checks don't change.
- **Geo file help panel:** the same mark next to each marked attribute's name, and a line under the table explains it.
- While the country's fields are `null`, both use the default configuration's EUDR fields (`eudrFieldIds(null)`).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `manual-farm-entry`: the form marks the EUDR fields.
- `farm-upload`: the geo file help panel marks the EUDR attributes.

## Impact

- Web code: new `apps/web/src/components/reusable/EudrMark.tsx`; `apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts`, `ManualFarmFields.tsx`; `apps/web/src/utils/geoAttributes.ts`; `apps/web/src/components/page/uploadData/GeoFileFieldsHelp.tsx`; `apps/web/src/locales/{es,en}/manualFarm.json`, `apps/web/src/locales/{es,en}/common.json`.
- Web tests: `manualFarm/ManualFarmModalForm.test.ts`, `manualFarm/ManualFarmModal.test.tsx`, `utils/geoAttributes.test.ts`, `uploadData/GeoFileFieldsHelp.test.tsx`.
- Unchanged: what the form and the geo reader require or send, the API.

## Non-goals

- Making a marked field mandatory or blocking the farm.
- The template, the banner (`eudr-flag-template-banner`) and the admin (`eudr-flag-admin-ui`).
- Marks in the farm details, the results tables, the report or the exports.
