## ADDED Requirements

### Requirement: Out-of-range core numbers are errors of their row

In the production quantity and the area, a value that is negative or not finite, written as a number or as a text number in the page language's format, SHALL be an error of its row in the Excel reader (methods 1 and 3) and of its feature in a geo file (methods 2 and 3). The error SHALL name the field, the value and the row or feature, and say that it must be a positive, finite number. A source with such an error SHALL NOT be uploadable. Zero SHALL NOT be an error. A text number whose first group of thousands starts with `0` (`"0.500"` in Spanish, `"0,500"` in English) is not in the page language's format, so it SHALL get the invalid-number error of "Text numbers follow the page language".

#### Scenario: A negative area in an Excel

- **WHEN** the page is in Spanish and row 5 of an Excel has the number `-3` in "Superficie [hectáreas]"
- **THEN** the source shows ««Superficie [hectáreas]» (-3) en la fila 5 debe ser un número positivo y finito.» and can't be uploaded

#### Scenario: An overflowing production quantity in a geo file

- **WHEN** a feature's production quantity is a text of 400 nines
- **THEN** that feature has the out-of-range error and the source can't be uploaded

#### Scenario: A zero-led group in Spanish

- **WHEN** the page is in Spanish and row 5 has the text `"0.500"` in the area
- **THEN** row 5 has the invalid-number error saying that in Spanish decimals are written with a comma

#### Scenario: Zero

- **WHEN** row 5 has the area `0`
- **THEN** row 5 has no number error
