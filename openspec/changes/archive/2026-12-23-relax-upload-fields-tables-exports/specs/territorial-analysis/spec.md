## MODIFIED Requirements

### Requirement: The farm's detail shows the country's configurable fields

The farm's detail in the side panel SHALL show, after the crop type and before the selected
layer's result, one row for each configurable field of the selected country's upload fields
(builtin `region` and `association`, the core `documents`, and every custom field) that is enabled and
has a value on that farm, in the order of the country's fields. Each row SHALL be labelled with
the field's label in the UI language. A disabled field, a field without a value on the farm, and
an `attributes` entry that no enabled custom field names SHALL NOT be shown. Core fields SHALL
keep the rows they have today and SHALL NOT be repeated; the crop type SHALL keep its own row,
shown only when the farm has a crop type, and the production fields (`productionDate`,
`productionDateEnd`, `production`) SHALL NOT get a row. While the country's fields have not
arrived, or after they failed to load, the detail SHALL show only the rows it shows without
configurable fields.

A value SHALL be formatted by its field's type:

- a number with the UI language's separators and every decimal it was uploaded with;
- a date as `d MMM yyyy` in the UI language, or as written when it is not a calendar day;
- a link as a link that opens in a new tab only when it is an `http` or `https` URL, and as
  plain text otherwise;
- text as written.

Each document SHALL be shown by its name, or "Documento N" / "Document N" when it has none, as a
link under the same rule.

#### Scenario: Default configuration and a farm without configurable values

- **WHEN** the country uses the default upload fields and the user opens the detail of a farm
  without region, association, documents or attributes
- **THEN** the detail shows exactly the producer, ID, area, crop type and result rows

#### Scenario: A farm without a crop type

- **WHEN** the user opens the detail of a farm whose `cropType` is null
- **THEN** the detail shows no crop type row, and no "null" or empty value

#### Scenario: Documents with a country's stored flags

- **WHEN** CO's `fields.json` stores `documents` disabled and a farm has a document named "Permiso"
- **THEN** the detail shows the "Documentos" row with "Permiso"

#### Scenario: A custom field with a value

- **WHEN** CO has an enabled custom field `rfa` of type `text` labelled "Certificación RFA" and the
  detail of a farm whose `attributes` has `rfa: "RA-123"` is open in Spanish
- **THEN** the detail shows "Certificación RFA:" with "RA-123", before the layer result

#### Scenario: A custom field without a value

- **WHEN** CO has the enabled custom field `rfa` and the farm's `attributes` has no `rfa`
- **THEN** the detail shows no "Certificación RFA" row

#### Scenario: A disabled field

- **WHEN** CO's `region` is disabled and the farm has a region
- **THEN** the detail shows no region row

#### Scenario: A link

- **WHEN** an enabled custom field of type `link` has the value `https://example.org/cert.pdf`
- **THEN** the detail shows it as a link to that URL that opens in a new tab

#### Scenario: A value that is not an http(s) link

- **WHEN** an enabled custom field of type `link` has the value `javascript:alert(1)`
- **THEN** the detail shows it as plain text, not as a link

#### Scenario: Number and date in English

- **WHEN** the UI is in English and the farm has `1234.5` for a `number` field and `2026-03-05`
  for a `date` field
- **THEN** the detail shows "1,234.5" and "5 Mar 2026"
