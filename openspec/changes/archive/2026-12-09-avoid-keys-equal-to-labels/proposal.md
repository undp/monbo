## Why

Review finding r4861325539 on PR #256 (CAMPOS-4 of undp/monbo#236): `POST /admin/fields` already refuses a label that equals another custom field's key, but not the opposite. A new field's generated key can equal, as the Excel reader compares headers, the Spanish or English label of another field. After a reorder the reader then assigns that column to the wrong field and one value silently overwrites the other.

## What Changes

- The key generated for a new custom field skips any value equal to another field's label (es or en, compared as the reader does), adding `_2`, `_3` and so on.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `upload-fields`: the key rule of "Create a custom field".

## Non-goals

- Validating `PUT /admin/fields` order or hand-written `fields.json` files.
- Changing the reader.

## Impact

- `apps/api/app/modules/admin/fields.py` and its test. No contract change.
