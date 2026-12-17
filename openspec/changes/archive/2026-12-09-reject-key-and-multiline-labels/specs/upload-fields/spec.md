## MODIFIED Requirements

### Requirement: Rules shared by the field admin routes

Labels SHALL have `es` and `en` of 1 to 60 characters after trimming, and examples 1 to 100. A body that breaks a shape rule (an empty or too long label, an unknown type, an unknown property) SHALL be rejected with 422 and nothing SHALL be written. Labels SHALL be compared as the Excel reader compares headers: ignoring case, surrounding spaces and repeated inner spaces. A label SHALL NOT equal the Spanish or English label of another field of the country: that SHALL be rejected with 400 naming the other field. A label SHALL NOT equal the key of another custom field of the country, since the reader also recognizes a custom field by its key: that SHALL be rejected with 400 naming that field. A label SHALL NOT contain a line break, since the reader reads each line of a header as a name of its own: that SHALL be rejected with 400. A label SHALL NOT equal a fixed Spanish or English header the Excel reader always recognizes (the headers of the template's 19 columns before per-country fields, and the old template's "País" / "Country") unless it is a header of the field's own column: that SHALL be rejected with 400 naming the field that header belongs to. A test SHALL check that the API's list of fixed headers equals the web reader's.

Every write SHALL go through the storage module under its lock. It SHALL keep every other entry of `fields.json` exactly as stored, unknown properties included. When the country has no file, the first write SHALL store every core and builtin field explicitly in the default order. When the file can't be read, isn't a JSON list or is invalid, a write SHALL be rejected with 409 saying it must be fixed on the share, and the file SHALL NOT be changed. The storage module SHALL NOT write a file that its own validation would reject. After a write, `GET /fields` SHALL return the new configuration on the next call.

#### Scenario: Unknown properties survive an edit

- **WHEN** CO's `fields.json` has `{"id": "region", "enabled": true, "hint": "x"}` and a CO admin disables `association`
- **THEN** the stored `region` entry still has `"hint": "x"`

#### Scenario: Invalid file not overwritten

- **WHEN** CO's `fields.json` has a repeated id and a CO admin creates a field
- **THEN** the response is 409, the file is byte-for-byte unchanged, and `GET /fields?country=CO` still returns the default configuration

#### Scenario: Repeated label

- **WHEN** a CO admin creates a field labelled "Región"
- **THEN** the response is 400 naming `region`, and nothing is written

#### Scenario: A label that is another field's fixed header

- **WHEN** CO renamed `association` to "Cooperativa" and a CO admin creates a field labelled "Asociación", or labelled "  país "
- **THEN** the response is 400 naming `association` (or `country`), and nothing is written

#### Scenario: A builtin keeps its own fixed header

- **WHEN** a CO admin puts `region` with `label: {"es": "Región", "en": "Region"}`
- **THEN** the label is saved

#### Scenario: Inner spaces

- **WHEN** CO has a custom field labelled "Lote A" and a CO admin creates a field labelled "Lote  A"
- **THEN** the response is 400 naming the first field

#### Scenario: A label that is another field's key

- **WHEN** CO has the custom field `lote` relabelled "Parcela", and a CO admin creates a field labelled "Lote"
- **THEN** the response is 400 naming `lote`, and nothing is written

#### Scenario: A field keeps its own key as a label

- **WHEN** a CO admin puts the custom field `lote` with the label "lote"
- **THEN** the label is saved

#### Scenario: A label with a line break

- **WHEN** a CO admin creates a field labelled "Lote\nA"
- **THEN** the response is 400, and nothing is written
