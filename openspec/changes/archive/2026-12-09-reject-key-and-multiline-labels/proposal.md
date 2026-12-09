## Why

Review finding r4861207667 on PR #256 (CAMPOS-4 of undp/monbo#236): the Excel reader recognizes a custom field by its key as well as its labels, and the first claim wins (`headerMatcher`, `apps/web/src/utils/templateHeaders.ts`). The admin doesn't stop a label from equalling another custom field's key: rename `lote` to "Parcela", create "Lote" (key `lote_2`), and both columns of the generated template read as `lote`. A required `lote_2` then fails to upload; an optional one silently overwrites `lote`'s value. The reader also splits a header by lines, and the API accepts labels with line breaks. The user chose on 2026-12-09 to reject both in the admin API.

## What Changes

- The field admin rejects with 400 a label equal to another custom field's key (same normalization as the reader), naming that field.
- The field admin rejects with 400 a label with a line break.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `upload-fields`: the admin's label rules.

## Non-goals

- Changing the reader. Validating hand-written `fields.json` files.

## Impact

- `apps/api/app/modules/admin/fields.py` and `apps/api/tests/modules/admin/test_fields.py`. No contract change.
