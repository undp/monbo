## ADDED Requirements

### Requirement: The Excel's example row is dropped by position

The Excel reader SHALL read the headers from row 2 and SHALL NOT read row 3, by its position, whether it is empty, holds the template's example or holds anything else. Every row from row 4 down that isn't empty SHALL be read as a farm, and every message about a farm SHALL name the row it is on in the file, empty rows above it included.

When row 3 looks like a farm, that is, its production date cell is a valid date (the template's example never is), reading the file SHALL show a warning that says row 3 is the example row, isn't read, and that a farm on it must move to row 4 or below. The warning SHALL NOT block the file. This SHALL hold for the Excel with coordinates and for the Excel joined to a geo file.

#### Scenario: A blank example row

- **WHEN** the user drops an Excel whose row 3 is empty and whose farms QA-301, QA-302 and QA-303 are on rows 4, 5 and 6
- **THEN** the three farms are listed, and a problem of QA-302 names row 5

#### Scenario: A farm on row 3

- **WHEN** the user drops an Excel whose example row was deleted, so its first farm, with production date 10/02/2025, is on row 3
- **THEN** that farm isn't listed, the farms from row 4 are, and a warning says row 3 is the example row and that a farm on it must move to row 4 or below

#### Scenario: The template's example

- **WHEN** the user drops an Excel whose row 3 is the template's example
- **THEN** no warning about row 3 is shown

### Requirement: A repeated ID inside one file is marked on its rows

In a listed Excel with coordinates, and in a listed geo file without an attached Excel, each listed row whose ID (as the upload compares IDs) repeats the ID of another listed row of the same file SHALL be marked as a problem: «El ID {{id}} se repite en el Excel (filas {{rows}})» with the file rows of every repeated row, or «El ID {{id}} se repite en el archivo geográfico (elementos {{features}})» with their 1-based positions. The file SHALL NOT be uploadable while such a mark remains. The marks SHALL follow the listed rows: removing a row SHALL recompute them, so removing all but one of the repeated rows clears the others' marks. A row without an ID SHALL NOT be marked. All texts SHALL be in `es` and `en`.

#### Scenario: Two rows with one ID

- **WHEN** the user drops an Excel whose rows 4 and 5 both have ID QA-401
- **THEN** both rows are marked «El ID QA-401 se repite en el Excel (filas 4, 5)» and the file can't be uploaded

#### Scenario: Removing one of them

- **WHEN** the user then removes the row on row 5
- **THEN** the row on row 4 has no mark, and the file can be uploaded

#### Scenario: A geo file

- **WHEN** the user drops a GeoJSON whose features 1 and 3 both have ID G-1
- **THEN** both are marked «El ID G-1 se repite en el archivo geográfico (elementos 1, 3)»
