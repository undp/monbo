## Why

The admin API accepts a layer's coverage period and dataset after `layer-coverage-contract`, but the admin
form neither shows nor sends them. Since a `PUT /admin/layers/{id}` replaces every editable field, a save
from today's form would also clear them. Country admins need to fill these fields themselves: the dev and
prod shares are only updated through the admin (EUDR-1, undp/monbo#193).

## What Changes

- The layer form gets a "Coverage and dataset" section with four optional fields: period start, period end,
  dataset version and dataset release date. Dates use a date input (`yyyy-mm-dd`).
- The form loads the stored values, sends them on every save (`null` when empty), and checks dates and
  `start <= end` before calling the API, with the same rules as the API.
- New texts in `es` and `en`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `layer-administration`: the admin UI edits the coverage period and dataset fields.

## Impact

- Web: `src/components/page/admin/layerFormState.ts`, `LayerForm.tsx`, `src/locales/{es,en}/admin.json`, and
  their tests (`layerFormState.test.ts`, `AdminLayerPages.test.tsx`).
- No API or contract change (it uses what `layer-coverage-contract` generated).

## Non-goals

- Showing these fields in the layers list or in the public app or report (EUDR-2, EUDR-4, EUDR-7).
- Changing `publishDate` or any other attribute field.
