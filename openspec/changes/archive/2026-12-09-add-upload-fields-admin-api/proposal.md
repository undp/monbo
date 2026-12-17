## Why

CAMPOS-1 (undp/monbo#237, PR #248) made each country's upload fields readable from
`<CC>/fields.json` and `GET /fields`, but nothing writes that file: a country's admin can't
add a field, make one required or reorder the template without editing the share by hand.
CAMPOS-3 (undp/monbo#239) gives the admin routes to do it, scoped to the session's country
like `/admin/categories`.

## What Changes

- New admin routes under `/admin/fields`, scoped to the token's country:
  - `GET /admin/fields`: the country's effective fields in order, whether they are the
    default configuration, and the file's problems (`readable`, `errors`).
  - `POST /admin/fields`: create a custom field from its Spanish/English label, type and an
    optional example. The API makes the permanent `key` from the Spanish label (lowercase
    ASCII, at most 10 characters, `_2`, `_3`... when taken, disabled fields included).
  - `PUT /admin/fields/{key}`: labels, example, `required` and `inReport`. A different
    `type` answers 400 (D11).
  - `PATCH /admin/fields/{key}`: `enabled`.
  - `PUT /admin/fields`: the order of the whole list (D5), core fields included (D14).
- Readable 400s for every rule: a core field changed other than by position, a label on
  `documents`, an example on a builtin field, a changed type, the 11th custom field, a label
  repeated with another field, an order that isn't a permutation of the current list.
- `LayerStore.update_fields`: one locked read-modify-write of `fields.json` that keeps every
  other entry exactly as stored (unknown keys included), writes the default fields
  explicitly the first time, refuses to overwrite a file that can't be read or is invalid
  (409), and never writes a file that `parse_fields` would reject.
- `pnpm contracts`: `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts`.

## Non-goals

- The admin page (change `add-upload-fields-admin-page`).
- Using the configuration in the upload, tables, report or exports (CAMPOS-4 to CAMPOS-8).
- Deleting a field or changing its `key` or type (D11).
- Repairing or resetting an invalid `fields.json` from the admin: it is fixed on the share.
- Any change to `GET /fields` or to how `fields.json` is read and validated (CAMPOS-1).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `upload-fields`: adds the admin routes that write a country's `fields.json`.

## Impact

- API: `app/modules/admin/fields.py` (new), `app/modules/admin/models.py`,
  `app/modules/admin/__init__.py`, `app/modules/layers/store.py`,
  `app/modules/layers/fields.py`.
- Contracts: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts`. CAMPOS-2 regenerates
  the same files in parallel: whichever merges second re-runs `pnpm contracts`.
- Storage: writes `<CC>/fields.json` on the share, under the store lock.
