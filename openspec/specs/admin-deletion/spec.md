# admin-deletion Specification

## Purpose
TBD - created by archiving change delete-custom-upload-fields. Update Purpose after archive.
## Requirements
### Requirement: Deleted entries are tombstones

When an admin route deletes an entry of a country file (`fields.json` today; `categories.json` and `index.json` when they gain deletion), the storage module SHALL replace the entry, in place, by a tombstone: an object with the entry's `id`, of the same type as a live entry's, and `"deleted": true`, and nothing else. `deleted` SHALL be the JSON boolean `true`; any other value SHALL make the entry invalid under the file's own validation rules. A tombstone's `id` SHALL be one a deletable entry of that file could have, and SHALL NOT appear again in the same file, live or as another tombstone: a repeated id SHALL be the file's repeated-id problem.

A tombstone SHALL NOT be returned by any public route, admin listing or lookup by id, SHALL NOT count toward any limit and SHALL NOT be part of any order a route asks for. Its id SHALL stay reserved forever: every id the API generates or assigns for that file SHALL treat it as taken. Every write SHALL keep the file's tombstones exactly as stored. No route SHALL undo a deletion.

#### Scenario: A deleted field leaves a tombstone

- **WHEN** CO's `fields.json` has the custom field `certificac` and a CO admin deletes it
- **THEN** the file has `{"id": "certificac", "deleted": true}` at the position the field had, and `GET /fields?country=CO` doesn't list `certificac`

#### Scenario: The key stays reserved

- **WHEN** CO deleted `certificac` and a CO admin creates a field labelled "Certificación RFA"
- **THEN** the new field's key is `certific_2`

#### Scenario: Later writes keep the tombstone

- **WHEN** CO deleted `certificac` and a CO admin then disables `region`, creates a field and reorders the fields
- **THEN** `{"id": "certificac", "deleted": true}` is still in CO's `fields.json`

#### Scenario: A half-deleted entry

- **WHEN** CO's `fields.json` has `{"id": "lote", "deleted": "true"}`
- **THEN** the file is invalid, CO uses the default configuration, and an error names the entry

