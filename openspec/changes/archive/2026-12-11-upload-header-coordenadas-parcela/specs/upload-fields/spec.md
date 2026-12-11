## ADDED Requirements

### Requirement: A label can't equal a legacy fixed header

The fixed headers a label SHALL NOT equal (see "Rules shared by the field admin routes") SHALL include the legacy names the Excel reader still recognizes for a column, such as "coordenadas finca" for the coordinates column, with the same exception for a header of the field's own column. The refusal SHALL be the same 400 `label_fixed_header`, naming the field that owns the column and the clashing name as the reader spells it. The API's list of fixed headers, legacy names included, SHALL equal the web reader's, checked by a test.

#### Scenario: The legacy coordinates header

- **WHEN** a CO admin creates a field labelled "Coordenadas  Finca"
- **THEN** the response is 400 `label_fixed_header` naming the field `coordinates` and the name "coordenadas finca", and nothing is written

#### Scenario: The current coordinates header

- **WHEN** a CO admin relabels a custom field "coordenadas parcela" in Spanish
- **THEN** the response is 400 `label_fixed_header` naming the field `coordinates` and the name "coordenadas parcela"
