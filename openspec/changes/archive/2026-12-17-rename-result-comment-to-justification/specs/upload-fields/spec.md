## MODIFIED Requirements

### Requirement: Create a custom field

`POST /admin/fields` SHALL create a custom field in the session's country from `label` (`es` and `en`), `type` (`text`, `number`, `date` or `link`) and an optional `example` (`es` and `en`). The request SHALL NOT accept a key: the API SHALL make it from the Spanish label, in lowercase ASCII letters, digits and underscores, starting with a letter and at most 10 characters ("Certificación RFA" → `certificac`), SHALL use `field` when the label has no letter to start one with, and SHALL add `_2`, `_3` and so on (shortening the base to stay within 10 characters) when the key is reserved, is a core or builtin id in any case, is already used in the country's file, by an enabled, disabled or deleted field, equals, as the reader compares headers, the Spanish or English label of another field, or equals, compared the same way, a name the geo file import reads or a property the GeoJSON export writes on its own (see "Rules shared by the field admin routes"). The new field SHALL be enabled, not required, in the report, and SHALL be added at the end of the list. The response SHALL be 201 with the field and its key. The request SHALL be rejected with 400 when the country already has 10 custom fields, disabled ones included and deleted ones not.

#### Scenario: Create a certification field

- **WHEN** a CO admin posts `label: {"es": "Certificación RFA", "en": "RFA certification"}` and `type: "text"`
- **THEN** the response is 201 with `id: "certificac"`, `kind: "custom"`, `enabled: true`, `required: false`, `inReport: true`, and `GET /fields?country=CO` lists it last

#### Scenario: Key taken by a disabled field

- **WHEN** CO has a disabled custom field `lote` labelled "Lote de cosecha" and a CO admin creates a field labelled "Lote"
- **THEN** the new field gets `id: "lote_2"` and `lote` is unchanged

#### Scenario: Key taken by a deleted field

- **WHEN** CO deleted the custom field `certificac` and a CO admin creates a field labelled "Certificación RFA"
- **THEN** the new field gets `id: "certific_2"` and the tombstone of `certificac` is unchanged

#### Scenario: Key equal to another field's label

- **WHEN** CO has a custom field `variedad` labelled "Variedades" and a CO admin creates a field labelled "Variedades de café"
- **THEN** the new field gets `id: "variedad_2"`, not `variedades`

#### Scenario: Key equal to a geo file name

- **WHEN** a CO admin creates a field labelled "Cultivo." (Shapefile name `CULTIVO`), "Área (ha)" (`AREA_HA`) or "Status:" (the export's `status`)
- **THEN** the new field gets `id: "cultivo_2"`, `"area_ha_2"` or `"status_2"`

#### Scenario: Key equal to the results comment

- **WHEN** a CO admin creates a field labelled "Justificaciones" and a farm's justification is exported to Excel or GeoJSON in Spanish and uploaded again
- **THEN** the new field gets `id: "justificac"`, and the upload gives back the field's value, not the justification

#### Scenario: Eleventh custom field

- **WHEN** CO has 10 custom fields, 2 of them disabled, and a CO admin posts a new one
- **THEN** the response is 400 saying the limit is 10, and the file is unchanged

#### Scenario: A deletion frees a place

- **WHEN** CO has 10 custom fields, deletes one, and a CO admin posts a new one
- **THEN** the response is 201

### Requirement: Rules shared by the field admin routes

Labels SHALL have `es` and `en` of 1 to 60 characters after trimming, and examples 1 to 100. A body that breaks a shape rule (an empty or too long label, an unknown type, an unknown property) SHALL be rejected with 422 and nothing SHALL be written. Labels SHALL be compared as the Excel reader compares headers: ignoring case, surrounding spaces and repeated inner spaces. A label SHALL NOT equal the Spanish or English label of another field of the country: that SHALL be rejected with 400 naming the other field. A label SHALL NOT equal the key of another custom field of the country, since the reader also recognizes a custom field by its key: that SHALL be rejected with 400 naming that field. A label SHALL NOT contain a line break, since the reader reads each line of a header as a name of its own: that SHALL be rejected with 400. A label SHALL NOT equal a fixed Spanish or English header the Excel reader always recognizes (the headers of the template's 19 columns before per-country fields, and the old template's "País" / "Country") unless it is a header of the field's own column: that SHALL be rejected with 400 naming the field that header belongs to. A test SHALL check that the API's list of fixed headers equals the web reader's. A label SHALL NOT equal a name the geo file import reads for a fixed column (its GeoJSON name, its Shapefile name or an alias, such as `productionDate`, `CANTIDAD` or `ProducerName`), since a fixed name always wins there over a custom field, unless it is a name of the field's own column: that SHALL be rejected with 400 naming the field that name belongs to. A label SHALL NOT equal a property the GeoJSON export writes on its own (the validation `status`, `ProductionPlace`) nor the justification header of the exports («Justificación», «Justification») nor the three columns the validation Excel export adds after the template's («Resultado Validación», «Tipo de Inconsistencia», «Porcentaje de Traslape» and their English names, each compared as one name), since the export writes it over a custom field of the same name and an upload of the export would read it as that field: that SHALL be rejected with 400 naming the property. These rules SHALL apply only to the admin routes: a saved `fields.json` SHALL NOT be revalidated against them, and an edit whose label, in both languages and as the reader compares, equals the field's stored label SHALL NOT validate it again, so a saved field that now conflicts can still have its other properties edited; a label that differs in either language SHALL be validated in full. A test SHALL check that the API's lists equal the geo file import's names, the export's own properties, the justification header and the validation export's headers in both languages, and a web test SHALL check the fixture against the headers the validation export writes.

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
