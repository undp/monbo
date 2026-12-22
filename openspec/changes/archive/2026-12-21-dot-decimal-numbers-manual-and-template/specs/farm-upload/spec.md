## ADDED Requirements

### Requirement: The template shows how to write numbers

The upload template's example row (row 3) SHALL say, in the template's language, that decimals are written with a point, above the example value, in the production quantity (`Decimales con punto` / `Decimal point`, then `48.5`) and the area (then `5.57`). A custom `number` field without its own example SHALL have the hint `Número (decimales con punto: 1.5)` / `Number (decimal point: 1.5)`. The example row SHALL stay dropped by position (see "The Excel's example row is dropped by position").

#### Scenario: The Spanish template

- **WHEN** the user downloads the Spanish template for method 1
- **THEN** row 3 shows "Decimales con punto" and `48.5` under "Cantidad producción", and "Decimales con punto" and `5.57` under "Superficie [hectáreas]"

#### Scenario: A custom number field

- **WHEN** CO has the custom `number` field `peso` without an example and its English template is generated
- **THEN** row 3 of that column shows "Number (decimal point: 1.5)"

#### Scenario: The example row is not data

- **WHEN** the user uploads the template with its example row untouched and one farm in row 4
- **THEN** only the farm of row 4 is read, with no error from row 3
