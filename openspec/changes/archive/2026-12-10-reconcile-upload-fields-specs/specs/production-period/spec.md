## MODIFIED Requirements

### Requirement: The templates show the date format and the end-date column

Under the default configuration, the upload templates (cards 1 and 3, es and en) SHALL have an optional column
"Fecha fin producción" / "Production end date" right after "Fecha producción" /
"Production date". Their example row SHALL show the date format and an example:
`dd/mm/aaaa` and `25/11/2024` in Spanish, `dd/mm/yyyy` and `25/11/2024` in English.
The end column's example SHALL say it is only filled in for a range. Every cell of
the end column SHALL have the same style as the production date cell of its row
(text format, font, fill and borders), so the column looks like its neighbours.

#### Scenario: Downloading the Spanish template

- **WHEN** the user downloads the Spanish template of card 1 for a country without `fields.json`
- **THEN** column C is "Fecha producción" with the example `dd/mm/aaaa` `25/11/2024`, and column D is "Fecha fin producción", not mandatory

#### Scenario: The end column has borders

- **WHEN** the user opens any of the four default templates in Excel
- **THEN** the empty data cells of column D have the same borders as those of column C


