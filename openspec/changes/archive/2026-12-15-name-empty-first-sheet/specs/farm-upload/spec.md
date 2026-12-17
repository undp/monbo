## MODIFIED Requirements

### Requirement: An Excel that can't be read says why

When an Excel can't be opened (damaged, cut short or protected with a password), the step SHALL list
it with the error "No se pudo leer el archivo. Revisa que sea un Excel (.xlsx o .xls) válido y sin
contraseña" / "The file could not be read. Check that it is a valid Excel (.xlsx or .xls) without a
password". When none of its sheets has any text, the step SHALL list it with "El archivo está vacío" /
"The file is empty". When its first sheet, the only one read, has no text but another sheet does, the
step SHALL list it with "La primera hoja está vacía. Pon tus parcelas en la primera hoja del Excel" /
"The first sheet is empty. Put your farms in the Excel's first sheet". In every case the file SHALL add no farms, SHALL NOT be uploadable, SHALL
NOT be taken for an Excel without coordinates, and the step SHALL stop showing it as being read. An
Excel attached to a geo file SHALL give the same errors on the geo file's block, which SHALL keep its
geometries and still let the user change or remove the Excel.

#### Scenario: A damaged Excel

- **WHEN** the user drops on method 1 an .xlsx cut in half
- **THEN** it is listed with the error that the file could not be read, and the step no longer says
  "Leyendo…"

#### Scenario: A blank Excel

- **WHEN** the user drops an Excel with nothing written in it, or a 0-byte .xlsx
- **THEN** it is listed with "El archivo está vacío", and no farm is added

#### Scenario: The farms are on the second sheet

- **WHEN** the user drops an Excel whose first sheet is blank and whose second sheet has the farms
- **THEN** it is listed with the error that the first sheet is empty, and no farm is added

#### Scenario: A damaged Excel next to a geo file

- **WHEN** the user attaches a damaged Excel to a listed GeoJSON
- **THEN** the GeoJSON's block shows the error, and attaching a valid Excel instead clears it

#### Scenario: A template without farms

- **WHEN** the user drops the template with its header rows and no farm
- **THEN** it isn't reported as empty nor as unreadable
