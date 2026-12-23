## ADDED Requirements

### Requirement: Writes of a report's fields

The field admin routes of a report (`/admin/reports/{report}/fields`) SHALL write:
- `fields.json` alone for `eudr`;
- for any other report, the report's own entry in `reports.json` for its flags, membership and order, and `fields.json` for the catalogue: a custom field's creation, labels, example and deletion, and the labels of `region` and `association`.

A write that touches both files SHALL hold the store's lock across both, and SHALL write `fields.json` first:
- a creation SHALL first add the field to `fields.json` (disabled there unless the report is `eudr`) and then to the report;
- a deletion SHALL first leave the tombstone in `fields.json` and then remove the key from every report that lists it.

If the second write fails, the field SHALL stay usable: a field created but not added appears out of the report, and a deleted key still listed by a report is dropped on read. Each file SHALL keep every entry the write doesn't touch exactly as stored. A write SHALL be rejected with 409, without changing either file:
- when `fields.json` can't be read, isn't a JSON list or is invalid;
- when the report's write needs `reports.json` and it can't be read.

#### Scenario: Flags of another report don't touch the catalogue

- **WHEN** a CO admin makes `cropType` required in `organico`
- **THEN** only `organico`'s entry in `reports.json` changes, and CO's `fields.json` is byte for byte unchanged

#### Scenario: A failed second write after a creation

- **WHEN** a CO admin creates a field from `organico`'s editor and writing `reports.json` fails after `fields.json` was written
- **THEN** the API answers 500, the field exists in `fields.json` disabled, and `organico` lists it with `enabled: false` until the admin adds it

#### Scenario: Unreadable reports file

- **WHEN** CO's `reports.json` is not valid JSON and a CO admin patches a field of `organico`
- **THEN** the API answers 409 and neither file changes
