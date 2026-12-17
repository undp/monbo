## ADDED Requirements

### Requirement: List a country's fields for administration

`GET /admin/fields` SHALL return, for the country of the admin's session only, the same effective field list in order as `GET /fields` for that country, disabled fields included, together with `isDefault` (true when the country has no file or its file is invalid or unreadable), `readable` (false when the file can't be read or parsed as a JSON list), `errors` (the file's problems, without the storage path) and `customFieldsMax` (10). The request SHALL NOT accept a country.

#### Scenario: No file

- **WHEN** CO has no `fields.json` and a CO admin calls `GET /admin/fields`
- **THEN** the response is 200 with the default configuration, `isDefault: true`, `readable: true` and no errors

#### Scenario: Invalid file reported

- **WHEN** CO's `fields.json` has a custom field with `type: "list"`
- **THEN** the response has the default configuration, `isDefault: true`, `readable: true`, and an error that names the entry and its type

### Requirement: Create a custom field

`POST /admin/fields` SHALL create a custom field in the session's country from `label` (`es` and `en`), `type` (`text`, `number`, `date` or `link`) and an optional `example` (`es` and `en`). The request SHALL NOT accept a key: the API SHALL make it from the Spanish label, in lowercase ASCII letters, digits and underscores, starting with a letter and at most 10 characters ("Certificación RFA" → `certificac`), SHALL use `field` when the label has no letter to start one with, and SHALL add `_2`, `_3` and so on (shortening the base to stay within 10 characters) when the key is reserved, is a core or builtin id in any case, or is already used in the country's file, by an enabled or disabled field. The new field SHALL be enabled, not required, in the report, and SHALL be added at the end of the list. The response SHALL be 201 with the field and its key. The request SHALL be rejected with 400 when the country already has 10 custom fields, disabled ones included.

#### Scenario: Create a certification field

- **WHEN** a CO admin posts `label: {"es": "Certificación RFA", "en": "RFA certification"}` and `type: "text"`
- **THEN** the response is 201 with `id: "certificac"`, `kind: "custom"`, `enabled: true`, `required: false`, `inReport: true`, and `GET /fields?country=CO` lists it last

#### Scenario: Key taken by a disabled field

- **WHEN** CO has a disabled custom field `lote` labelled "Lote de cosecha" and a CO admin creates a field labelled "Lote"
- **THEN** the new field gets `id: "lote_2"` and `lote` is unchanged

#### Scenario: Eleventh custom field

- **WHEN** CO has 10 custom fields, 2 of them disabled, and a CO admin posts a new one
- **THEN** the response is 400 saying the limit is 10, and the file is unchanged

### Requirement: Edit a field

`PUT /admin/fields/{key}` SHALL replace a builtin or custom field's `required` and `inReport`, and its `label` and `example` where the field has them: a custom field SHALL have a label and MAY have an example; `region` and `association` MAY have a label (null restores the default label); `documents` SHALL have neither. A `type` different from the stored one SHALL be rejected with 400, since the type is fixed at creation. `enabled` SHALL change only through `PATCH /admin/fields/{key}` with `{"enabled": <bool>}`. Both SHALL reject a core field with 400 saying that only its position can change, and SHALL answer 404 for a key that is not a field of the session's country.

#### Scenario: Make a custom field required

- **WHEN** CO has the custom field `certificac` and a CO admin puts its labels with `required: true`
- **THEN** `GET /fields?country=CO` returns `certificac` required, and `GET /fields?country=EC` is unchanged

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

### Requirement: Reorder a country's fields

`PUT /admin/fields` SHALL take `order`, the ids of every field of the session's country, core, builtin and custom, enabled or not, each exactly once, and SHALL store the fields in that order. An `order` that misses a field, names an unknown one or repeats one SHALL be rejected with 400 naming the ids involved. The response SHALL be the same body as `GET /admin/fields`.

#### Scenario: Move a core field

- **WHEN** a CO admin puts an order with `cropType` right after `producer`
- **THEN** `GET /fields?country=CO` returns `cropType` right after `producer` and every other field in the order sent

#### Scenario: Stale order

- **WHEN** CO gained a custom field after the admin's page loaded and the admin puts an order without it
- **THEN** the response is 400 naming the missing field, and the order is unchanged

### Requirement: Rules shared by the field admin routes

Labels SHALL have `es` and `en` of 1 to 60 characters after trimming, and examples 1 to 100. A body that breaks a shape rule (an empty or too long label, an unknown type, an unknown property) SHALL be rejected with 422 and nothing SHALL be written. A label SHALL NOT equal, ignoring case and surrounding spaces, the Spanish or English label of another field of the country: that SHALL be rejected with 400 naming the other field.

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
