## MODIFIED Requirements

### Requirement: Create a custom field

`POST /admin/fields` SHALL create a custom field in the session's country from `label` (`es` and `en`), `type` (`text`, `number`, `date` or `link`) and an optional `example` (`es` and `en`). The request SHALL NOT accept a key: the API SHALL make it from the Spanish label, in lowercase ASCII letters, digits and underscores, starting with a letter and at most 10 characters ("Certificación RFA" → `certificac`), SHALL use `field` when the label has no letter to start one with, and SHALL add `_2`, `_3` and so on (shortening the base to stay within 10 characters) when the key is reserved, is a core or builtin id in any case, is already used in the country's file, by an enabled or disabled field, or equals, as the reader compares headers, the Spanish or English label of another field. The new field SHALL be enabled, not required, in the report, and SHALL be added at the end of the list. The response SHALL be 201 with the field and its key. The request SHALL be rejected with 400 when the country already has 10 custom fields, disabled ones included.

#### Scenario: Create a certification field

- **WHEN** a CO admin posts `label: {"es": "Certificación RFA", "en": "RFA certification"}` and `type: "text"`
- **THEN** the response is 201 with `id: "certificac"`, `kind: "custom"`, `enabled: true`, `required: false`, `inReport: true`, and `GET /fields?country=CO` lists it last

#### Scenario: Key taken by a disabled field

- **WHEN** CO has a disabled custom field `lote` labelled "Lote de cosecha" and a CO admin creates a field labelled "Lote"
- **THEN** the new field gets `id: "lote_2"` and `lote` is unchanged

#### Scenario: Key equal to another field's label

- **WHEN** CO has a custom field `variedad` labelled "Variedades" and a CO admin creates a field labelled "Variedades de café"
- **THEN** the new field gets `id: "variedad_2"`, not `variedades`

#### Scenario: Eleventh custom field

- **WHEN** CO has 10 custom fields, 2 of them disabled, and a CO admin posts a new one
- **THEN** the response is 400 saying the limit is 10, and the file is unchanged
