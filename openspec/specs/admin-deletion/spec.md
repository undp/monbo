# admin-deletion Specification

## Purpose
TBD - created by archiving change delete-custom-upload-fields. Update Purpose after archive.
## Requirements
### Requirement: Deleted entries are tombstones

When an admin route deletes an entry of a country file (`fields.json`, `categories.json`, `reports.json` or `index.json`), the storage module SHALL replace the entry, in place, by a tombstone: an object with the entry's `id`, of the same type as a live entry's, and `"deleted": true`, and nothing else; a report's tombstone also has `field_keys`, the keys of its custom fields and of its own field tombstones. A custom field deleted from a report other than EUDR is an entry of that report's `fields` list in `reports.json`, and its tombstone SHALL replace it there, in place. An entry SHALL be a tombstone if and only if it has the key `deleted`. `deleted` SHALL be the JSON boolean `true`; any other value SHALL make the entry invalid under the file's own validation rules. A tombstone's `id` SHALL be one a deletable entry of that file (or of that report's `fields`) could have, and SHALL NOT appear again in the same file or report's `fields`, live or as another tombstone: a repeated id SHALL be the file's (or the report's) repeated-id problem. "And nothing else" describes what the API writes, not a read check: a reader SHALL ignore any other key of a tombstone and SHALL NOT reject a tombstone, in any of the four files, because it has one.

A tombstone SHALL NOT be returned by any public route, admin listing or lookup by id, SHALL NOT count toward any limit and SHALL NOT be part of any order a route asks for. Its id SHALL stay reserved forever: every id the API generates or assigns for that file SHALL treat it as taken, and every custom field key the API generates SHALL treat as taken every key of `fields.json` (read without validating the whole file) and of every report of the country, field tombstones and the `field_keys` of report tombstones included. Every write SHALL keep the file's tombstones exactly as stored. No route SHALL undo a deletion.

`tools/layers-ops periods` SHALL skip the tombstones of a country's `index.json` (they have no coverage period to fill) and SHALL publish them unchanged, in their positions.

A tombstone in `categories.json` or `index.json` SHALL be safe under the release before tombstones (a rollback): that release's reader SHALL reject it as one invalid entry and hide it, without crashing, without hiding the file's other entries and without listing the deleted entry again. Each unit that brings deletion to one of those files SHALL pin this with a test against that release's reader.

#### Scenario: A deleted field leaves a tombstone

- **WHEN** CO's `fields.json` has the custom field `certificac` and a CO admin deletes it from the EUDR report
- **THEN** the file has `{"id": "certificac", "deleted": true}` at the position the field had, and `GET /fields?country=CO` doesn't list `certificac`

#### Scenario: A field deleted from another report

- **WHEN** CO's `organico` has the custom field `cert_org` and a CO admin deletes it from `organico`
- **THEN** `organico`'s `fields` has `{"id": "cert_org", "deleted": true}` at the position the field had, and `organico` no longer lists `cert_org`

#### Scenario: The key stays reserved

- **WHEN** CO deleted `certificac` and a CO admin creates a field labelled "Certificación RFA"
- **THEN** the new field's key is `certific_2`

#### Scenario: A key deleted in another report stays reserved

- **WHEN** CO's `organico` deleted `cert_org` and a CO admin creates a field labelled "Cert org" in the EUDR report
- **THEN** the new field's key is `cert_org_2`

#### Scenario: Later writes keep the tombstone

- **WHEN** CO deleted `certificac` and a CO admin then disables `region`, creates a field and reorders the fields
- **THEN** `{"id": "certificac", "deleted": true}` is still in CO's `fields.json`

#### Scenario: A half-deleted entry

- **WHEN** CO's `fields.json` has `{"id": "lote", "deleted": "true"}`
- **THEN** the file is invalid, CO uses the default configuration, and an error names the entry

#### Scenario: Extra keys on a tombstone

- **WHEN** CO's `categories.json` has `{"id": "frontier", "deleted": true, "note": "removed in March"}`
- **THEN** the entry is a valid tombstone: `frontier` is not listed, no error names it, and a new category named "Frontier" gets the id `frontier_2`

#### Scenario: A key named deleted makes a tombstone

- **WHEN** CO's `categories.json` has a complete `frontier` category that also has `"deleted": false`
- **THEN** the entry is rejected as an invalid tombstone and `frontier` is not listed

#### Scenario: Periods keep the tombstones

- **WHEN** CO's `index.json` has a tombstone for layer 4 between two layers without a coverage period and an operator runs `tools/layers-ops periods`
- **THEN** the two layers get their periods, and the tombstone is published unchanged in its position

#### Scenario: Rolling back over a category tombstone

- **WHEN** CO's `categories.json` has `{"id": "frontier", "deleted": true}` and the valid category `wetlands`, and it is read by the release before tombstones
- **THEN** `frontier` is rejected as one invalid entry and is not listed, `wetlands` is listed, and nothing raises

#### Scenario: A report tombstone

- **WHEN** CO's `reports.json` has `{"id": "organico", "deleted": true}`
- **THEN** `GET /reports?country=CO` doesn't list `organico`, and no error names the entry

#### Scenario: A report tombstone keeps its field keys

- **WHEN** CO's `reports.json` has `{"id": "organico", "deleted": true, "field_keys": ["cert_org"]}` and a CO admin creates a field labelled "Cert org" in the EUDR report
- **THEN** the new field's key is `cert_org_2`

### Requirement: Delete and edit actions in the admin

Wherever the admin offers to delete an item (a field, a category, a layer or a report type), the row SHALL offer it as a trash icon button, and wherever it offers to edit an item, as a pencil icon button. Taking a suggested field out of a report (`upload-fields`, "Fields administration UI") SHALL be offered the same way. Each icon button SHALL have an accessible name and a tooltip that say the action and the item's name («Eliminar Certificación RFA», «Editar Certificación RFA»). An off-limits edit or delete SHALL keep showing its reason as visible text, except a published layer's trash in the layers list (`layer-administration`) and an upload field's pencil (`upload-fields`): their tooltip SHALL say the reason instead, and the reason SHALL be the button's accessible description, while its accessible name stays the action and the item's name.

The trash icon SHALL open a confirmation modal that names the item, says what deleting it does and that it can't be undone, and offers «Cancelar» and «Eliminar». The modal of a suggested field taken out of a report SHALL say instead that the field can be added again. Only «Eliminar» SHALL call the API. «Cancelar», Escape, the backdrop and the close button SHALL close the modal without calling the API. While the deletion is pending, the modal's buttons SHALL be off-limits and the modal SHALL NOT close. The modal and the icon buttons SHALL be shared by the admin's report editor, report types, categories and layers pages.

#### Scenario: Cancel doesn't delete

- **WHEN** a CO admin opens the delete modal of `certificac` and chooses «Cancelar»
- **THEN** the modal closes and the delete API is not called

#### Scenario: Confirm deletes once

- **WHEN** a CO admin opens the delete modal of `certificac` and chooses «Eliminar»
- **THEN** the delete API is called once with `certificac`, and the buttons are off-limits until it answers

#### Scenario: Named icon buttons

- **WHEN** a CO admin opens the built-in report's editor
- **THEN** the row of `certificac` has buttons named «Editar Certificación RFA» and «Eliminar Certificación RFA», and no button with the text «Editar»

#### Scenario: A suggested field's modal

- **WHEN** a CO admin opens the delete modal of `region` in the built-in report's editor
- **THEN** the modal says the field can be added again with «Agregar campo», and doesn't say it can't be undone

#### Scenario: An off icon button with its reason in the tooltip

- **WHEN** an admin icon button is off and is given the reason «Oculta GFW 2020-2023 para poder eliminarla.»
- **THEN** it keeps the name «Eliminar GFW 2020-2023», its accessible description is the reason, and pointing at it shows the reason as its tooltip

#### Scenario: A reason on an enabled icon button

- **WHEN** an admin icon button named «Eliminar Áreas de prueba» is enabled and is given a reason
- **THEN** its tooltip says «Eliminar Áreas de prueba» and it has no accessible description

