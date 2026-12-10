## Why

A country's admin can create custom upload fields but can't remove one it no longer
needs: the admin module forbids it in writing (`apps/api/app/modules/admin/fields.py:4`)
and there is no `DELETE` route. D18 of the upload fields orchestration (undp/monbo#236,
decided 2026-12-10) allows deleting custom fields, as long as their key stays reserved
forever: keys are generated from the Spanish label (`new_field_key`,
`apps/api/app/modules/admin/fields.py:147`), so a deletion that left no trace would give
the same key to the next field with the same label. Categories (CAMPOS-13) and layers
(CAMPOS-14) will gain deletion next, with the same rule for their ids, so this change
also fixes the convention they follow.

## What Changes

- `DELETE /admin/fields/{key}` deletes a custom field of the session's country: 400 for
  a core or builtin field, 404 for a key that is not a field of the country. The
  response is the country's field list, like `PUT /admin/fields`.
- A deleted field leaves a **tombstone** in `fields.json`, in place of its entry:
  `{"id": "<key>", "deleted": true}`. It is never listed, edited, reordered or counted
  toward the 10 custom fields, and `POST /admin/fields` treats its key as taken.
- `POST /farms/parse` drops a deleted key from `attributes` instead of answering 400, so
  a tab opened before the deletion still uploads.
- The tombstone convention (format, reservation, what readers and `tools/layers-ops`
  see) is written in `design.md` and in a new `admin-deletion` spec, for CAMPOS-13
  (`categories.json`) and CAMPOS-14 (`index.json`) to follow.
- D11 changes from "fields are never deleted" to "fields are disabled or, when custom,
  deleted; a key is never reused". `CLAUDE.md` says so.
- Contract: one new route; `openapi.json` and `schema.d.ts` regenerated.

## Capabilities

### New Capabilities

- `admin-deletion`: how an admin deletion is stored (a tombstone that reserves the id)
  and what every reader of a country file does with it.

### Modified Capabilities

- `upload-fields`: the fields file accepts tombstones; a new delete route; key creation,
  the custom field cap, reorder and the parse route account for deleted keys.

## Non-goals

- Deleting categories (CAMPOS-13) or layers (CAMPOS-14), and the admin UI for deleting
  (the next change, `admin-delete-confirmation-ui`).
- Deleting `region`, `association` or `documents`: they are still disabled (D18).
- Undeleting a field, or listing the reserved keys in the admin.
- Reserving a deleted field's labels: a new field may take them.

## Impact

- API: `app/modules/layers/fields.py`, `app/modules/layers/store.py`,
  `app/modules/admin/fields.py`, `app/modules/farms/fields.py`,
  `app/modules/farms/validations.py`, and their tests.
- Contracts: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts`.
- `CLAUDE.md` (the upload field invariant). `docs/maps.md` and `docs/architecture.md` are
  the documenter's.
