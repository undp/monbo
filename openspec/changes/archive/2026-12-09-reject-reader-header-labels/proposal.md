## Why

Review finding r4859571853 on PR #256 (CAMPOS-4 of undp/monbo#236): the Excel reader always recognizes today's fixed es/en headers and lets them win over a label, but the field admin (CAMPOS-3) only stops a label from repeating another field's label, compared with `strip().casefold()` (`apps/api/app/modules/admin/fields.py:86-100`). So an admin can rename `association` to "Cooperativa" and create a required custom field "Asociación": the template the app generates then fails to upload with "missing required column". The user chose on 2026-12-09 to fix it at the source, in the admin API.

## What Changes

- The field admin rejects, with 400, a label equal to a fixed header the reader recognizes, unless it is a header of the field's own column (`region` may be labelled "Región").
- Labels are compared as the reader compares headers: case, surrounding spaces and repeated inner spaces don't matter.
- A shared fixture holds the reader's fixed headers; an API test and a web test check both sides against it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `upload-fields`: the admin's label rules.

## Non-goals

- Validating hand-written `fields.json` files on the share (`parse_fields`): only the admin routes change.
- Changing the reader.

## Impact

- `apps/api/app/modules/admin/fields.py` and its tests; a new fixture `apps/web/src/test/fixtures/readerHeaderNames.json`; a web parity test. No contract change.
