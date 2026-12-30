## MODIFIED Requirements

### Requirement: Field kinds

A country's upload fields SHALL be an ordered list in which every field has an `id` and one of three kinds:

- **core**: `id`, `producer`, `coordinates` (the coordinates format, geometry type and coordinates columns), `area` and `documents` (three document name/link pairs). Core fields SHALL always be enabled and always in the report, SHALL keep their default labels, and SHALL have fixed required flags: required for `producer` and `coordinates`, not required for `id`, `area` and `documents`.
- **builtin**: `productionDate`, `productionDateEnd`, `production` (quantity and unit), `cropType`, `region` and `association`. Each SHALL have `enabled`, `required` and `in_report`. Only `region` and `association` SHALL have a label of their own; the other builtin fields SHALL keep their default labels. In the EUDR report (`fields.json`), `productionDate`, `production` and `cropType` are the EUDR minimum: they SHALL always be enabled, required and in the report, whatever their stored flags, which SHALL be ignored without making the file invalid. In every other report each builtin field SHALL take that report's flags and, for `region` and `association`, that report's label (see `report-types`, "Effective fields of a report"). A builtin field MAY be out of a report: it is then listed disabled.
- **custom**: a field created by a country's admin in one report, identified by its `key`. It SHALL belong to that report only: the EUDR report's custom fields live in `fields.json`, another report's in its entry of `reports.json`. Its key SHALL be unique in the country.

The order of the list SHALL be the order of the template's columns and of the Excel export's columns. In the report and the GeoJSON export, the farm's own data, `region` and `association` keep a fixed place, and the custom fields follow the list's order; the farm details show the configurable fields in the list's order. No field SHALL carry a visible-in-tables flag.

#### Scenario: Kinds in a response

- **WHEN** `GET /fields?country=CO` answers
- **THEN** every field carries `kind` `core`, `builtin` or `custom`, the five core fields and six builtin fields are each present exactly once, and no field has a `visibleInTable` property

#### Scenario: The production fields are builtin

- **WHEN** `GET /fields?country=CO` answers
- **THEN** `productionDate`, `productionDateEnd`, `production` and `cropType` have `kind: "builtin"`, and `documents` has `kind: "core"`, `enabled: true`, `required: false` and `inReport: true`

#### Scenario: Stored flags can't relax the EUDR minimum

- **WHEN** CO's `fields.json` has `{"id": "cropType", "enabled": false}` and `{"id": "production", "required": false, "in_report": false}`
- **THEN** `GET /fields?country=CO` returns `cropType` and `production` enabled, required and in the report, the file is not reported as invalid, and its stored entries are unchanged

#### Scenario: Another report relaxes them

- **WHEN** CO's `organico` lists `{"id": "cropType", "enabled": true, "required": false}` and doesn't list `production`
- **THEN** `organico`'s `cropType` is enabled and optional, and its `production` is disabled

#### Scenario: A custom field belongs to one report

- **WHEN** CO's `fields.json` has the custom field `lote` and CO's `organico` has the custom field `cert_org`
- **THEN** `GET /fields?country=CO` lists `lote` and not `cert_org`, and `organico`'s fields list `cert_org` and not `lote`

### Requirement: Per-country fields file

In the per-country layout, each country folder MAY contain `fields.json`, a JSON list, read only through the storage module and under the same lock as `index.json`. It holds the EUDR report's fields.

An entry with a `deleted` key SHALL be the tombstone of a deleted custom field: its `deleted` SHALL be `true` and its `id` SHALL follow the custom key rules below; a core or builtin id SHALL NOT be a tombstone. A tombstone SHALL NOT be a field of the country: it reserves its key (see the `admin-deletion` capability).

An entry whose `id` is a core id SHALL only set that field's position: any other key SHALL be ignored, `enabled`, `required`, `in_report` and `label` included. An entry whose `id` is a builtin id MAY set:

- `enabled`, `required` and `in_report` as booleans; a missing one takes the builtin's default (`enabled: true` and `in_report: true` for every builtin; `required: true` for `productionDate`, `production` and `cropType`, and `required: false` for `productionDateEnd`, `region` and `association`);
- `label`, with `es` and `en` of 1 to 60 characters, only for `region` and `association`;
- `removed`, a boolean defaulting to `false`. A builtin with `removed: true` SHALL be out of the EUDR report: it SHALL be served with `enabled`, `required` and `in_report` all `false`, whatever its other flags. The API SHALL write it as `{"id": <id>, "enabled": false, "removed": true}`, so a reader that ignores `removed` reads it as disabled. On `productionDate`, `production` and `cropType`, `removed` SHALL be ignored like any stored flag that relaxes the EUDR minimum.

Any other entry SHALL be a custom field with:

- `id` (its key) matching `^[a-z][a-z0-9_]{0,9}$` and not one of `id`, `area`, `country`, `croptype`, `documents`, `producer`, `production`, `region`;
- `type`: `text`, `number`, `date` or `link`;
- `label`, with `es` and `en` of 1 to 60 characters;
- an optional `example`, with `es` and `en` of 1 to 100 characters;
- optional boolean flags defaulting to `enabled: true`, `required: false` and `in_report: true`.

Values SHALL be validated strictly: a string, a number or null SHALL NOT count as a boolean. Unknown keys SHALL be ignored. Core and builtin fields missing from the file SHALL be appended after the listed ones, in default order, with their default flags, and SHALL NOT count as a problem.

#### Scenario: Reordering and a custom field

- **WHEN** CO's `fields.json` lists `region` first, then a custom `lote` of type `text`, then the remaining fields
- **THEN** `GET /fields?country=CO` returns `region` first, then `lote` with `kind: "custom"`, `type: "text"` and its labels, then the remaining fields in file order

#### Scenario: Partial file

- **WHEN** CO's `fields.json` only lists `{"id": "association", "required": true}` and `{"id": "cropType"}`
- **THEN** the response starts with `association` (required) and `cropType` (enabled, required and in the report), and continues with the other core and builtin fields in default order with default flags

#### Scenario: Core fields can't be changed

- **WHEN** CO's `fields.json` contains `{"id": "producer", "enabled": false, "required": false, "in_report": false, "label": {"es": "Socio", "en": "Member"}}`
- **THEN** `producer` is returned enabled, required, in the report and with its default labels, at the position of that entry

#### Scenario: Stored flags of documents are ignored

- **WHEN** CO's `fields.json` contains `{"id": "documents", "enabled": false, "required": true, "in_report": false}`
- **THEN** the file is valid, and `documents` is returned enabled, not required and in the report, at the position of that entry

#### Scenario: A production field turned off

- **WHEN** CO's `fields.json` contains `{"id": "production", "enabled": false}` and `{"id": "cropType", "required": false, "in_report": false}`
- **THEN** `production` is returned with `enabled: false`, `required: false` and `inReport: false`, and `cropType` enabled, not required and out of the report

#### Scenario: A label on a production field

- **WHEN** CO's `fields.json` contains `{"id": "cropType", "label": {"es": "Cultivo", "en": "Crop"}}`
- **THEN** the file is invalid and an error names the entry

#### Scenario: A tombstone is not a field

- **WHEN** CO's `fields.json` lists `region`, `{"id": "certificac", "deleted": true}` and a custom `lote`
- **THEN** `GET /fields?country=CO` returns `region`, then `lote`, and no `certificac`

#### Scenario: A builtin can't be a tombstone

- **WHEN** CO's `fields.json` contains `{"id": "region", "deleted": true}`
- **THEN** the file is invalid and an error names the entry

#### Scenario: A builtin out of the EUDR report

- **WHEN** CO's `fields.json` contains `{"id": "region", "removed": true}`
- **THEN** `GET /fields?country=CO` returns `region` with `enabled: false`, `required: false` and `inReport: false`, and `GET /admin/reports/eudr/fields` lists it in `availableBuiltins`, not in `fields`

#### Scenario: A reader that ignores removed

- **WHEN** the API took `association` out of CO's EUDR report and the file is read by a release that doesn't know `removed`
- **THEN** that release returns `association` disabled

#### Scenario: The EUDR minimum can't be removed by hand

- **WHEN** CO's `fields.json` contains `{"id": "cropType", "removed": true}`
- **THEN** `GET /fields?country=CO` returns `cropType` enabled, required and in the report, and the file is not reported as invalid

#### Scenario: A non-boolean removed

- **WHEN** CO's `fields.json` contains `{"id": "region", "removed": "yes"}`
- **THEN** the file is invalid and an error names the entry

### Requirement: List a country's fields for administration

`GET /admin/reports/{report}/fields` SHALL return, for the report `{report}` of the country of the admin's session only:
- `fields`: the fields in the report, in its order, published or not, enabled or not; a builtin field out of the report SHALL NOT be in it;
- `availableBuiltins`: the builtin fields out of the report, in default order, as `GET /reports` serves them;
- `isDefault`, `readable` and `errors`: for `eudr`, whether the country has no `fields.json` or it is invalid or unreadable (`isDefault`), whether it can be read and parsed as a JSON list (`readable`) and its problems without the storage path (`errors`); for any other report, `isDefault: false`, `readable: true` and no errors;
- `customFieldsMax` (10, per report).

The request SHALL NOT accept a country. A report the country doesn't have, has deleted or whose entry was rejected SHALL answer 404.

#### Scenario: No file

- **WHEN** CO has no `fields.json` and a CO admin calls `GET /admin/reports/eudr/fields`
- **THEN** the response is 200 with the default configuration in `fields`, no `availableBuiltins`, `isDefault: true`, `readable: true` and no errors

#### Scenario: Invalid file reported

- **WHEN** CO's `fields.json` has a custom field with `type: "list"`
- **THEN** the response for `eudr` has the default configuration, `isDefault: true`, `readable: true`, and an error that names the entry and its type

#### Scenario: A new report's fields

- **WHEN** CO has the unpublished report `organico` with only the core fields and a CO admin calls `GET /admin/reports/organico/fields`
- **THEN** `fields` lists exactly the five core fields and `availableBuiltins` lists `productionDate`, `productionDateEnd`, `production`, `region`, `cropType` and `association`

#### Scenario: Another report's fields

- **WHEN** CO's `fields.json` has the custom field `lote` and a CO admin calls `GET /admin/reports/organico/fields`
- **THEN** neither `fields` nor `availableBuiltins` has `lote`

#### Scenario: The old route is gone

- **WHEN** a CO admin calls `GET /admin/fields`
- **THEN** the API answers 404

### Requirement: Create a custom field

`POST /admin/reports/{report}/fields` SHALL create a custom field in the report `{report}` of the session's country from `label` (`es` and `en`), `type` (`text`, `number`, `date` or `link`) and an optional `example` (`es` and `en`): in `fields.json` for `eudr`, in the report's entry of `reports.json` for any other report. The request SHALL NOT accept a key: the API SHALL make it from the Spanish label, in lowercase ASCII letters, digits and underscores, starting with a letter and at most 10 characters ("Certificación RFA" → `certificac`), SHALL use `field` when the label has no letter to start one with, and SHALL add `_2`, `_3` and so on (shortening the base to stay within 10 characters) when the key is reserved, is a core or builtin id in any case, is already a key of any report of the country (EUDR included), by an enabled, disabled or deleted field, equals, as the reader compares headers, the Spanish or English label of another field of the report, or equals, compared the same way, a name the geo file import reads or a property the GeoJSON export writes on its own (see "Rules shared by the field admin routes"). The new field SHALL be enabled, not required and in the report, and SHALL be added at the end of the report's list. It SHALL be in no other report. The response SHALL be 201 with the field and its key. The request SHALL be rejected with 400 when the report already has 10 custom fields (disabled ones included, deleted ones not); another report's custom fields SHALL NOT count.

#### Scenario: Create a certification field

- **WHEN** a CO admin posts `label: {"es": "Certificación RFA", "en": "RFA certification"}` and `type: "text"` to `/admin/reports/eudr/fields`
- **THEN** the response is 201 with `id: "certificac"`, `kind: "custom"`, `enabled: true`, `required: false`, `inReport: true`, and `GET /fields?country=CO` lists it last

#### Scenario: Key taken by a disabled field

- **WHEN** CO has a disabled custom field `lote` labelled "Lote de cosecha" and a CO admin creates a field labelled "Lote"
- **THEN** the new field gets `id: "lote_2"` and `lote` is unchanged

#### Scenario: Key taken by a deleted field

- **WHEN** CO deleted the custom field `certificac` and a CO admin creates a field labelled "Certificación RFA"
- **THEN** the new field gets `id: "certific_2"` and the tombstone of `certificac` is unchanged

#### Scenario: Key taken in another report

- **WHEN** CO's EUDR report has the custom field `lote` labelled "Lote de cosecha" and a CO admin creates a field labelled "Lote" in `organico`
- **THEN** the new field gets `id: "lote_2"`

#### Scenario: Key equal to another field's label

- **WHEN** CO has a custom field `variedad` labelled "Variedades" and a CO admin creates a field labelled "Variedades de café" in the same report
- **THEN** the new field gets `id: "variedad_2"`, not `variedades`

#### Scenario: Key equal to a geo file name

- **WHEN** a CO admin creates a field labelled "Cultivo." (Shapefile name `CULTIVO`), "Área (ha)" (`AREA_HA`) or "Status:" (the export's `status`)
- **THEN** the new field gets `id: "cultivo_2"`, `"area_ha_2"` or `"status_2"`

#### Scenario: Key equal to the results comment

- **WHEN** a CO admin creates a field labelled "Justificaciones" and a farm's justification is exported to Excel or GeoJSON in Spanish and uploaded again
- **THEN** the new field gets `id: "justificac"`, and the upload gives back the field's value, not the justification

#### Scenario: Eleventh custom field

- **WHEN** CO's EUDR report has 10 custom fields, 2 of them disabled, and a CO admin posts a new one to `eudr`
- **THEN** the response is 400 saying the limit is 10, and the file is unchanged

#### Scenario: The cap counts one report

- **WHEN** CO's EUDR report has 10 custom fields and a CO admin posts a new one to `organico`
- **THEN** the response is 201

#### Scenario: A deletion frees a place

- **WHEN** CO's EUDR report has 10 custom fields, deletes one, and a CO admin posts a new one
- **THEN** the response is 201

#### Scenario: Created from another report

- **WHEN** a CO admin posts the label «N° de lote» / "Lot number" and `type: "text"` to `/admin/reports/organico/fields`
- **THEN** `organico` lists `n_de_lote` enabled, last and optional, its entry holds the definition, CO's `fields.json` is byte for byte unchanged, and `GET /fields?country=CO` doesn't list it

### Requirement: Edit a field

`PUT /admin/reports/{report}/fields/{key}` SHALL update a builtin or custom field of the report `{report}`: its `required` and `inReport`, and its `label` and `example` where the field has them, in that report only, as a partial update: a property the body omits SHALL keep its stored value, so `required`, `inReport`, `label` and `example` are all optional, and an explicit `null` for `required` or `inReport` SHALL be rejected with 422. A custom field SHALL have a label (`label: null` is 400) and MAY have an example (`example: null` removes it); `region` and `association` MAY have a label (`label: null` restores the default label, and SHALL be rejected with 400 naming the other field when another field of the report already uses that default label in either language); `productionDate`, `productionDateEnd`, `production` and `cropType` SHALL have neither (a `label` or an `example` is 400). A `type` different from the stored one SHALL be rejected with 400, since the type is fixed at creation. `enabled` (the «Activo» switch) SHALL change only through `PATCH /admin/reports/{report}/fields/{key}` with `{"enabled": <bool>}`. That route SHALL refuse to enable `productionDateEnd` while `productionDate` is disabled (see "The production end date depends on the production date"). Neither route SHALL add a field to the report ("Add a builtin field to a report" does). Both SHALL reject a core field with 400 saying that only its position can change, and SHALL answer 404 for a key that is not a field in the report `{report}` (a builtin out of the report, a deleted key, another report's field) or a report the country doesn't have. In the EUDR report, `productionDate`, `production` and `cropType` SHALL stay enabled, required and in the report: `PATCH` with `enabled: false`, and `PUT` with `required: false` or `inReport: false`, on one of them in `eudr` SHALL be rejected with 400 saying it is part of the EUDR minimum, and nothing SHALL be written. The same changes SHALL be accepted in any other report.

#### Scenario: Make a custom field required

- **WHEN** CO has the custom field `certificac` in its EUDR report, and a CO admin puts its labels with `required: true` in `eudr`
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

#### Scenario: Make the crop type optional and keep it out of the report

- **WHEN** CO's `organico` has `cropType` enabled and a CO admin puts `cropType` in `organico` with `required: false` and then with `inReport: false`
- **THEN** `GET /admin/reports/organico/fields` returns `cropType` enabled, not required and out of the PDF, and neither `fields.json` nor the stored entry gets a `label`

#### Scenario: Disable the production

- **WHEN** `organico` has `production` and a CO admin patches `production` in `organico` with `enabled: false`
- **THEN** `organico`'s `production` has `enabled: false`, `required: false` and `inReport: false`, and `GET /fields?country=CO` still returns `production` enabled and required

#### Scenario: A label on a production field

- **WHEN** a CO admin puts `cropType` with a `label`
- **THEN** the response is 400 and the file is unchanged

#### Scenario: Core field locked

- **WHEN** a CO admin puts `producer`, `coordinates` or `documents`, or patches one of them with `enabled: false`
- **THEN** the response is 400 saying that a core field can only change its position, and the file is unchanged

#### Scenario: Type change refused

- **WHEN** CO's custom field `lote` has `type: "text"` and a CO admin puts it with `type: "number"`
- **THEN** the response is 400 and `lote` keeps `type: "text"`

#### Scenario: Another country's field

- **WHEN** EC has a custom field `lote`, CO has none, and a CO admin puts or patches `lote`
- **THEN** the response is 404 and neither country's file changes

#### Scenario: The EUDR minimum can't be relaxed

- **WHEN** a CO admin patches `cropType` in `eudr` with `enabled: false`, or puts `production` in `eudr` with `required: false`, or `productionDate` in `eudr` with `inReport: false`
- **THEN** each response is 400 saying the field is part of the EUDR minimum, and `fields.json` is unchanged

#### Scenario: A label edited from another report

- **WHEN** `organico` has `region` and a CO admin puts `region` in `organico` with the label «Departamento» / "Department"
- **THEN** `organico`'s item for `region` holds that label, and `fields.json` and every other report keep their own

#### Scenario: Adding a field to a report

- **WHEN** `organico` doesn't list `region` and a CO admin patches `region` in `organico` with `enabled: true`, or puts it with `required: true`
- **THEN** the response is 404 and `organico`'s entry is unchanged

### Requirement: Reorder a country's fields

`PUT /admin/reports/{report}/fields` SHALL take `order`, the ids of every field in the report `{report}` of the session's country, core, builtin and custom, enabled or not, each exactly once, and SHALL store that report's fields in that order, without changing the order of any other report. A builtin field out of the report and a deleted key are not fields of the report: they SHALL NOT be part of `order`. For `eudr` the order SHALL be stored in `fields.json`, followed by the builtin entries out of the report and then the tombstones, each as stored. For any other report it SHALL be stored in its `reports.json` entry, followed by its tombstones; a core field the entry didn't list SHALL be written as `{"id": <id>}`. An `order` that misses a field, names an unknown, out-of-report or deleted one or repeats one SHALL be rejected with 400 naming the ids involved. The response SHALL be the same body as `GET /admin/reports/{report}/fields`.

#### Scenario: Move a core field

- **WHEN** a CO admin puts an order of `eudr` with `cropType` right after `producer`
- **THEN** `GET /fields?country=CO` returns `cropType` right after `producer` and every other field in the order sent, and `organico`'s order is unchanged

#### Scenario: Stale order

- **WHEN** CO's EUDR report gained a custom field after the admin's page loaded and the admin puts an order without it
- **THEN** the response is 400 naming the missing field, and the order is unchanged

#### Scenario: Reorder after a deletion

- **WHEN** CO deleted `certificac` and a CO admin puts an order of every remaining field of `eudr`
- **THEN** the response is 200, and CO's `fields.json` keeps `{"id": "certificac", "deleted": true}`

#### Scenario: Order naming a deleted field

- **WHEN** CO deleted `certificac` (in another tab) and a CO admin puts an order that still includes it
- **THEN** the response is 400 naming `certificac` as unknown, and the order is unchanged

#### Scenario: Each report keeps its own order

- **WHEN** `organico` has `region` and a CO admin puts an order of `organico` with `region` first
- **THEN** `organico`'s fields start with `region`, and `GET /fields?country=CO` keeps its order

#### Scenario: Only the fields in the report

- **WHEN** `organico` has only the core fields and a CO admin puts an order of those five
- **THEN** the response is 200 and `organico`'s entry lists exactly those five ids; an order that also names `cropType` is 400 naming it as unknown

#### Scenario: A builtin out of the EUDR report keeps its entry

- **WHEN** CO took `region` out of its EUDR report and a CO admin reorders `eudr`
- **THEN** `fields.json` still has `{"id": "region", "enabled": false, "removed": true}`, after the fields in the report

### Requirement: Rules shared by the field admin routes

Labels SHALL have `es` and `en` of 1 to 60 characters after trimming, and examples 1 to 100. A body that breaks a shape rule (an empty or too long label, an unknown type, an unknown property) SHALL be rejected with 422 and nothing SHALL be written. Labels SHALL be compared as the Excel reader compares headers: ignoring case, surrounding spaces and repeated inner spaces. A label SHALL NOT equal the Spanish or English label of another field of the same report: that SHALL be rejected with 400 naming the other field. A label MAY equal the label of a field of another report, since each report has its own template. A label SHALL NOT equal the key of another custom field of the same report, since the reader also recognizes a custom field by its key: that SHALL be rejected with 400 naming that field. A label SHALL NOT contain a line break, since the reader reads each line of a header as a name of its own: that SHALL be rejected with 400. A label SHALL NOT equal a fixed Spanish or English header the Excel reader always recognizes (the headers of the template's 19 columns before per-country fields, and the old template's "País" / "Country") unless it is a header of the field's own column: that SHALL be rejected with 400 naming the field that header belongs to. A test SHALL check that the API's list of fixed headers equals the web reader's. A label SHALL NOT equal a name the geo file import reads for a fixed column (its GeoJSON name, its Shapefile name or an alias, such as `productionDate`, `CANTIDAD` or `ProducerName`), since a fixed name always wins there over a custom field, unless it is a name of the field's own column: that SHALL be rejected with 400 naming the field that name belongs to. A label SHALL NOT equal a property the GeoJSON export writes on its own (the validation `status`, `ProductionPlace`) nor the justification header of the exports («Justificación», «Justification») nor the three columns the validation Excel export adds after the template's («Resultado Validación», «Tipo de Inconsistencia», «Porcentaje de Traslape» and their English names, each compared as one name), since the export writes it over a custom field of the same name and an upload of the export would read it as that field: that SHALL be rejected with 400 naming the property. These rules SHALL apply only to the admin routes: a saved `fields.json` or `reports.json` SHALL NOT be revalidated against them, and an edit whose label, in both languages and as the reader compares, equals the field's stored label SHALL NOT validate it again, so a saved field that now conflicts can still have its other properties edited; a label that differs in either language SHALL be validated in full. A test SHALL check that the API's lists equal the geo file import's names, the export's own properties, the justification header and the validation export's headers in both languages, and a web test SHALL check the fixture against the headers the validation export writes.

Every write SHALL go through the storage module under its lock, and SHALL write one file (`report-types`, "Writes of a report's fields"). It SHALL keep every other entry of that file exactly as stored, unknown properties included. When the country has no `fields.json`, the first write of the EUDR report SHALL store every core and builtin field explicitly in the default order. When `fields.json` can't be read, isn't a JSON list or is invalid, a write of the EUDR report SHALL be rejected with 409 saying it must be fixed on the share, and the file SHALL NOT be changed. The storage module SHALL NOT write a file that its own validation would reject. After a write, `GET /fields` and `GET /reports` SHALL return the new configuration on the next call.

#### Scenario: Unknown properties survive an edit

- **WHEN** CO's `fields.json` has `{"id": "region", "enabled": true, "hint": "x"}` and a CO admin disables `association` in `eudr`
- **THEN** the stored `region` entry still has `"hint": "x"`

#### Scenario: Invalid file not overwritten

- **WHEN** CO's `fields.json` has a repeated id and a CO admin creates a field in `eudr`
- **THEN** the response is 409, the file is byte-for-byte unchanged, and `GET /fields?country=CO` still returns the default configuration

#### Scenario: Repeated label

- **WHEN** a CO admin creates a field labelled "Región" in `eudr`
- **THEN** the response is 400 naming `region`, and nothing is written

#### Scenario: The same label in another report

- **WHEN** CO's EUDR report has the custom field `lote` labelled «Lote» and a CO admin creates a field labelled «Lote» in `organico`
- **THEN** the response is 201

#### Scenario: A label that is another field's fixed header

- **WHEN** CO renamed `association` to "Cooperativa" and a CO admin creates a field labelled "Asociación", or labelled "  país "
- **THEN** the response is 400 naming `association` (or `country`), and nothing is written

#### Scenario: A builtin keeps its own fixed header

- **WHEN** a CO admin puts `region` with `label: {"es": "Región", "en": "Region"}`
- **THEN** the label is saved

#### Scenario: A label that is a geo file name

- **WHEN** a CO admin creates a field labelled "CANTIDAD", or relabels a custom field "producerName" in English
- **THEN** the response is 400 naming `production` (or `producer`), and nothing is written

#### Scenario: A label that is an export property

- **WHEN** a CO admin creates a field labelled "Status", or labelled "Justification" in English
- **THEN** the response is 400 naming the property `status` (or `Justification`), and nothing is written

#### Scenario: A builtin keeps its own geo file name

- **WHEN** a CO admin puts `association` with `label: {"es": "ASOCIACION", "en": "Cooperative"}`
- **THEN** the label is saved

#### Scenario: A saved conflicting field stays valid

- **WHEN** CO's `fields.json` has a custom field `cultivo` labelled "Cultivo", and a CO admin makes it required
- **THEN** `GET /fields?country=CO` still returns CO's configuration with `cultivo`, and the flag is saved

#### Scenario: A saved conflicting field's example is edited

- **WHEN** CO's `fields.json` has a custom field `cultivo` labelled "Cultivo" / "Crop", and a CO admin puts the same label with a new `example`
- **THEN** the response is 200 and the example is saved; with the label "Cultivo" / "Crop variety" the response is 400 naming `cropType`

#### Scenario: A label that is a validation export header

- **WHEN** a CO admin creates a field labelled "Validation Result", or relabels a custom field "Tipo de Inconsistencia"
- **THEN** the response is 400 naming the header, and nothing is written

#### Scenario: Inner spaces

- **WHEN** CO's EUDR report has a custom field labelled "Lote A" and a CO admin creates a field labelled "Lote  A" in `eudr`
- **THEN** the response is 400 naming the first field

#### Scenario: A label that is another field's key

- **WHEN** CO's EUDR report has the custom field `lote` relabelled "Parcela", and a CO admin creates a field labelled "Lote" in `eudr`
- **THEN** the response is 400 naming `lote`, and nothing is written

#### Scenario: A field keeps its own key as a label

- **WHEN** a CO admin puts the custom field `lote` with the label "lote"
- **THEN** the label is saved

#### Scenario: A label with a line break

- **WHEN** a CO admin creates a field labelled "Lote\nA"
- **THEN** the response is 400, and nothing is written

### Requirement: Delete a custom field

`DELETE /admin/reports/{report}/fields/{key}` on a custom field of the report `{report}` of the session's country, enabled or not, required or not, SHALL delete it from that report by replacing its entry, in place, with the tombstone `{"id": "<key>", "deleted": true}` (see the `admin-deletion` capability): in `fields.json` for `eudr`, in the report's `fields` in `reports.json` for any other report. No other report SHALL change. The response SHALL be 200 with the same body as `GET /admin/reports/{report}/fields` for `{report}`. A core field SHALL be rejected with 400 saying that only its position can change. A builtin field SHALL be taken out of the report instead ("Take a builtin field out of a report"). A key that is not a field in the report, including a deleted one or another report's field, SHALL be answered with 404. The request SHALL NOT accept a country. Like every field admin write, it SHALL be rejected with 409 when the file it writes can't be read or, for `fields.json`, is invalid, without changing it.

A deleted field SHALL disappear from that report in `GET /reports` (and `GET /fields` for `eudr`) and `GET /admin/reports/{report}/fields`, and therefore from its template, reader, manual form, farm details, report and exports. `PUT`, `PATCH` and `DELETE /admin/reports/{report}/fields/{key}` SHALL answer 404 for it.

#### Scenario: Delete a certification field

- **WHEN** CO's EUDR report has the custom field `certificac` and a CO admin calls `DELETE /admin/reports/eudr/fields/certificac`
- **THEN** the response is 200 without `certificac` in `fields`, and `GET /fields?country=CO` doesn't list it

#### Scenario: Delete a field of another report

- **WHEN** CO's `organico` has the custom field `cert_org` and a CO admin calls `DELETE /admin/reports/organico/fields/cert_org`
- **THEN** `organico`'s entry has `{"id": "cert_org", "deleted": true}` at the field's position, `organico` no longer lists it, and CO's `fields.json` is byte for byte unchanged

#### Scenario: A builtin or core field

- **WHEN** a CO admin calls `DELETE /admin/reports/eudr/fields/cropType`, `…/producer` or `…/documents`
- **THEN** the response is 400 and CO's `fields.json` is unchanged

#### Scenario: Deleting a field used by several reports

- **WHEN** CO's EUDR report and `organico` each have a custom field `lote` (each with its own definition) and a CO admin deletes `lote` from `organico`'s editor
- **THEN** `organico`'s entry has `{"id": "lote", "deleted": true}` at its position, and `fields.json` and every other report still list their own `lote`

#### Scenario: Another country's field

- **WHEN** EC has the custom field `lote`, CO has none, and a CO admin calls `DELETE /admin/reports/eudr/fields/lote`
- **THEN** the response is 404 and EC's `fields.json` is unchanged

#### Scenario: Another report's field

- **WHEN** CO's EUDR report has the custom field `lote` and a CO admin calls `DELETE /admin/reports/organico/fields/lote`
- **THEN** the response is 404 and neither file changes

#### Scenario: Deleted twice, or edited after deletion

- **WHEN** CO deleted `certificac` from `eudr` and a CO admin calls `DELETE`, `PUT` or `PATCH /admin/reports/eudr/fields/certificac`
- **THEN** the response is 404

## ADDED Requirements

### Requirement: Add a builtin field to a report

`POST /admin/reports/{report}/fields/builtin` with `{"id": <builtin id>}` SHALL add a builtin field that is out of the report `{report}` of the session's country to it, enabled, not required and in the report, at the end of the report's list. For `eudr` it SHALL replace the field's entry in `fields.json` with `{"id": <id>, "enabled": true, "required": false, "in_report": true}` at the end of the file; for any other report it SHALL append that item to the report's `fields`. A field added again SHALL start with those flags and, for `region` and `association`, the default label. The response SHALL be 200 with the same body as `GET /admin/reports/{report}/fields`. The route SHALL answer 400 when the field is already in the report, and when it is `productionDateEnd` while the report's `productionDate` is not enabled; 422 when `id` is not a builtin id; 404 for a report the country doesn't have; and 409 when the file it writes can't be read or, for `fields.json`, is invalid. Nothing SHALL be written on any refusal.

#### Scenario: Add the region to a new report

- **WHEN** `organico` has only the core fields and a CO admin posts `{"id": "region"}` to `/admin/reports/organico/fields/builtin`
- **THEN** the response lists `region` last in `fields`, enabled, not required and in the report, `availableBuiltins` no longer has it, and CO's `fields.json` is unchanged

#### Scenario: Already in the report

- **WHEN** a CO admin posts `{"id": "region"}` to `/admin/reports/eudr/fields/builtin` while `region` is in the EUDR report
- **THEN** the response is 400 and `fields.json` is unchanged

#### Scenario: The end date needs the start date

- **WHEN** `organico` doesn't have `productionDate` and a CO admin posts `{"id": "productionDateEnd"}` to it
- **THEN** the response is 400 and `organico`'s entry is unchanged

#### Scenario: Back into the EUDR report

- **WHEN** CO took `association` out of its EUDR report and a CO admin posts `{"id": "association"}` to `/admin/reports/eudr/fields/builtin`
- **THEN** `GET /fields?country=CO` returns `association` last, enabled, not required and in the report, and `fields.json` has no `removed` for it

### Requirement: Take a builtin field out of a report

`DELETE /admin/reports/{report}/fields/{key}` on a builtin field in the report `{report}` SHALL take it out of the report, so the report stops asking for it and showing it, and it can be added again ("Add a builtin field to a report"). For `eudr` it SHALL replace the field's entry in `fields.json`, in place, with `{"id": <id>, "enabled": false, "removed": true}`, dropping its label; for any other report it SHALL remove the field's item from the report's `fields`, its flags and label included. In `eudr`, `productionDate`, `production` and `cropType` SHALL be refused with 400 saying they are part of the EUDR minimum, and nothing SHALL be written. Every other report MAY take out any builtin field. A builtin field already out of the report SHALL answer 404. The response SHALL be 200 with the same body as `GET /admin/reports/{report}/fields`. Taking out `productionDate` SHALL leave `productionDateEnd` in the report, disabled while `productionDate` is out ("The production end date depends on the production date").

#### Scenario: Take the region out of the EUDR report

- **WHEN** a CO admin calls `DELETE /admin/reports/eudr/fields/region`
- **THEN** the response is 200 without `region` in `fields` and with it in `availableBuiltins`, `fields.json` has `{"id": "region", "enabled": false, "removed": true}` at its position, and `GET /fields?country=CO` returns `region` disabled

#### Scenario: The EUDR minimum stays

- **WHEN** a CO admin calls `DELETE /admin/reports/eudr/fields/cropType`
- **THEN** the response is 400 saying it is part of the EUDR minimum, and `fields.json` is unchanged

#### Scenario: Take the crop type out of another report

- **WHEN** `organico` has `cropType` and a CO admin calls `DELETE /admin/reports/organico/fields/cropType`
- **THEN** `organico`'s entry no longer lists `cropType`, `GET /reports?country=CO` returns `organico`'s `cropType` disabled, and `fields.json` is unchanged

#### Scenario: Already out

- **WHEN** `organico` doesn't have `region` and a CO admin calls `DELETE /admin/reports/organico/fields/region`
- **THEN** the response is 404
