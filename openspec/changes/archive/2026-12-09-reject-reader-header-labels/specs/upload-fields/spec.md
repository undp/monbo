## MODIFIED Requirements

### Requirement: Edit a field

`PUT /admin/fields/{key}` SHALL update a builtin or custom field's `required` and `inReport`, and its `label` and `example` where the field has them, as a partial update: a property the body omits SHALL keep its stored value, so `required`, `inReport`, `label` and `example` are all optional, and an explicit `null` for `required` or `inReport` SHALL be rejected with 422. A custom field SHALL have a label (`label: null` is 400) and MAY have an example (`example: null` removes it); `region` and `association` MAY have a label (`label: null` restores the default label, and SHALL be rejected with 400 naming the other field when another field already uses that default label in either language); `documents` SHALL have neither. A `type` different from the stored one SHALL be rejected with 400, since the type is fixed at creation. `enabled` SHALL change only through `PATCH /admin/fields/{key}` with `{"enabled": <bool>}`. Both SHALL reject a core field with 400 saying that only its position can change, and SHALL answer 404 for a key that is not a field of the session's country.

#### Scenario: Make a custom field required

- **WHEN** CO has the custom field `certificac` and a CO admin puts its labels with `required: true`
- **THEN** `GET /fields?country=CO` returns `certificac` required, and `GET /fields?country=EC` is unchanged

#### Scenario: Edit a disabled field's label

- **WHEN** CO's `lote` is disabled with stored `required: true` and a CO admin puts only a new `label`
- **THEN** the file keeps `required: true` and `in_report` as stored, and enabling `lote` again returns it required

#### Scenario: Flag on region stores no label

- **WHEN** a CO admin puts `region` with only `required: true` and the file had no `label` for it
- **THEN** the entry stored for `region` has `required: true` and no `label`

#### Scenario: Restoring a default label another field uses

- **WHEN** CO's `fields.json`, written on the share by hand, renames `region` to "Departamento" and has a custom field labelled "Región", and an admin puts `region` with `label: null`
- **THEN** the response is 400 naming that field and the file is unchanged

#### Scenario: Disable association

- **WHEN** a CO admin patches `association` with `enabled: false`
- **THEN** `GET /fields?country=CO` returns `association` with `enabled: false`, `required: false` and `inReport: false`

#### Scenario: Core field locked

- **WHEN** a CO admin puts `producer`, `cropType` or `production`, or patches one of them with `enabled: false`
- **THEN** the response is 400 saying that a core field can only change its position, and the file is unchanged

#### Scenario: Type change refused

- **WHEN** CO's custom field `lote` has `type: "text"` and a CO admin puts it with `type: "number"`
- **THEN** the response is 400 and `lote` keeps `type: "text"`

#### Scenario: Another country's field

- **WHEN** EC has a custom field `lote`, CO has none, and a CO admin puts or patches `lote`
- **THEN** the response is 404 and neither country's file changes

### Requirement: Rules shared by the field admin routes

Labels SHALL have `es` and `en` of 1 to 60 characters after trimming, and examples 1 to 100. A body that breaks a shape rule (an empty or too long label, an unknown type, an unknown property) SHALL be rejected with 422 and nothing SHALL be written. Labels SHALL be compared as the Excel reader compares headers: ignoring case, surrounding spaces and repeated inner spaces. A label SHALL NOT equal the Spanish or English label of another field of the country: that SHALL be rejected with 400 naming the other field. A label SHALL NOT equal a fixed Spanish or English header the Excel reader always recognizes (the headers of the template's 19 columns before per-country fields, and the old template's "País" / "Country") unless it is a header of the field's own column: that SHALL be rejected with 400 naming the field that header belongs to. A test SHALL check that the API's list of fixed headers equals the web reader's.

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
