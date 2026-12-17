## Why

`delete-custom-upload-fields` adds `DELETE /admin/fields/{key}`, but the admin's fields
page can't call it. D18 (undp/monbo#236, 2026-12-10) also asks for the same interaction
on the three admin pages: a trash icon that opens a confirmation modal, and a pencil
icon instead of the «Editar» text button. Categories (CAMPOS-13) and layers (CAMPOS-14)
reuse what this change builds, so the modal and the icons are built once, for the
admin.

## What Changes

- A reusable `ConfirmDeleteModal` for the admin: what is deleted, its consequences,
  «Cancelar» and «Eliminar», pending state, cancel never calls the API.
- Reusable `EditIconButton` (pencil) and `DeleteIconButton` (trash) for admin rows, each
  with an `aria-label` that names the item and a tooltip with the same text.
- The fields page: each custom field's row gets the trash icon; confirming calls
  `deleteAdminField` and shows the list the API returns. «Editar» becomes the pencil
  icon on every row that can be edited.
- `deleteAdminField` in `api/adminFields.ts`; i18n keys in `es` and `en`.
- A reader regression guard: a template column of a field the country no longer has is
  ignored without an error.

## Capabilities

### New Capabilities

None (`admin-deletion` is created by `delete-custom-upload-fields`).

### Modified Capabilities

- `admin-deletion`: adds the shared admin UI for deleting (icons and the confirmation
  modal).
- `upload-fields`: the fields administration UI deletes custom fields and edits through
  the pencil icon.

## Non-goals

- The categories and layers pages: CAMPOS-13 and CAMPOS-14 put the pencil and trash
  there, with this change's components.
- Deleting `region`, `association`, `documents` or core fields: their rows show no
  trash icon.
- Any API change (the previous change has it all).

## Impact

- Web: `api/adminFields.ts`, `components/page/admin/` (two new components, `FieldRow`,
  `AdminFieldsPageContent`, `fieldRules`), `locales/{es,en}/admin.json`, and tests.
