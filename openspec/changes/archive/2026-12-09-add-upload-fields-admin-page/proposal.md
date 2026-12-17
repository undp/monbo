## Why

The routes of `add-upload-fields-admin-api` let a country's admin configure its upload
fields, but the admin has no screen for them. CAMPOS-3 (undp/monbo#239) adds a «Campos»
page beside «Capas», «Categorías» and «Uso».

## What Changes

- `@/api/adminFields`: the client of `/admin/fields` (list, create, update, enable/disable,
  reorder), through the shared admin `request`.
- A page at `/[locale]/admin/fields` («Campos» / «Fields») and its sidebar and header-menu
  entry (`ADMIN_SECTIONS`):
  - the fields in order, one row each, with up and down controls;
  - core fields (producer, crop, production, coordinates, dates, ID, area) shown locked,
    with the reason: only their position can change;
  - switches for enabled, required and in report, each with its reason when it is off
    (core field, or field disabled);
  - a dialog to create a field (Spanish/English label, type, optional example) and to edit
    one (labels and example; the type shown, fixed), saying the key is made from the
    Spanish label and is permanent;
  - the file's problems, with every control locked, when the API reports the file as
    unreadable or invalid;
  - a fixed note that a public tab already open keeps the previous fields until it is
    reloaded.
- Every text in `locales/es` and `locales/en`, sizes from `typeScale`.

## Non-goals

- Using the configuration in the upload, tables, report or exports (CAMPOS-4 to CAMPOS-8).
- Deleting fields, changing a key or a type, drag-and-drop ordering.
- Repairing an invalid `fields.json` from the admin.
- Pushing changes to open public tabs (no polling, CAMPOS-1).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `upload-fields`: adds the admin page that administers a country's fields.

## Impact

- Web: `src/api/adminFields.ts`, `src/interfaces/UploadField.ts`,
  `src/components/page/admin/` (page content, row, dialog, rules),
  `src/app/[locale]/admin/(signed-in)/fields/page.tsx`,
  `src/components/reusable/Header/adminSections.ts`, `src/locales/{es,en}/{admin,common}.json`.
- Depends on the generated types of `add-upload-fields-admin-api`.
