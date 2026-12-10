## ADDED Requirements

### Requirement: Ambiguous text numbers are rejected

A number written as text with a single separator, `.` or `,`, followed by exactly three digits, after one to three digits that don't start with 0 (`"1.200"`, `"12,500"`, `"-3.400"`), SHALL be ambiguous: it can be a thousands separator or a decimal one. In the production quantity, the area and each custom `number` field, an ambiguous value SHALL NOT be converted to a number nor sent as a value: it SHALL be an error of its row in the Excel reader (methods 1 and 3) and of its feature in a geo file (methods 2 and 3), naming the field, the value and the row or feature, and asking to write the number without a thousands separator. A source with such an error SHALL NOT be uploadable.

A number cell of an Excel and a number of a geo file's attributes SHALL never be ambiguous. Text with no separator, with a separator followed by other than three digits (`"1200.5"`, `"1.5"`), with a leading group of `0` (`"0.500"`) or with two kinds of separator (`"1.200,5"`, `"1,200.5"`) SHALL be read as before.

#### Scenario: A GeoJSON with an ambiguous quantity

- **WHEN** the user drops a GeoJSON whose first feature has `"productionQuantity": "1.200"`
- **THEN** that row shows the error icon, its message names the production quantity, the value `1.200` and the feature and asks to write the number without a thousands separator, and the file can't be uploaded

#### Scenario: A plain decimal in a GeoJSON

- **WHEN** a feature has `"productionQuantity": "1200.5"`
- **THEN** its farm is sent with the production quantity 1200.5, in Spanish and in English

#### Scenario: A comma in a Shapefile

- **WHEN** a Shapefile's feature has `CANTIDAD` `"1,200"` as text, and the page is in Spanish
- **THEN** that feature has the ambiguous-number error instead of being read as 1.2

#### Scenario: A custom number in a geo file

- **WHEN** CO has the `number` custom field `peso` and a feature has `peso` `"2.500"`
- **THEN** that feature has the ambiguous-number error naming the field's label, and its farm has no `peso` attribute

#### Scenario: A text cell in an Excel

- **WHEN** the page is in English and row 4 of an Excel has the text `"1.200"` in "Production quantity"
- **THEN** the source shows an error naming "Production quantity", the value and row 4, and can't be uploaded

#### Scenario: A number cell in an Excel

- **WHEN** row 4 has the number cell 1200 in "Cantidad producción"
- **THEN** its farm is sent with the production quantity 1200 and no error

#### Scenario: The area

- **WHEN** a point's feature has `"area": "2.500"`
- **THEN** that feature has the ambiguous-number error naming the area
