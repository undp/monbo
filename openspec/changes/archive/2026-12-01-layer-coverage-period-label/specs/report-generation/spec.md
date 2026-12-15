## ADDED Requirements

### Requirement: The report labels each layer with its coverage period

The report SHALL label every layer with its coverage period, as the territorial-analysis requirement
"Every layer is labelled with its coverage period" defines it: under the layer's name in each farm
sheet's results, in the period column of the methodology's layers table, and in a "Período de
cobertura" row of the layer's scope page. It SHALL NOT print a layer's `baseline` and
`comparedAgainst` years as its period.

#### Scenario: GFW and TMF in Colombia

- **WHEN** a report is built for a farm in CO with GFW and TMF, both with `periodStart`
  "2021-01-01" and `periodEnd` "2023-12-31"
- **THEN** the farm sheet, the layers table and both scope pages label them "2021–2023", and
  "2020–2023" appears nowhere in the report

#### Scenario: A layer without coverage dates

- **WHEN** the report includes IDEAM with `baseline` 2020, `comparedAgainst` 2023 and no coverage
  dates
- **THEN** its farm-sheet row reads "Período de cobertura: no informado por la fuente", its cell in
  the layers table and its scope-page row read "No informado por la fuente"

#### Scenario: English report

- **WHEN** the same report is built in English
- **THEN** the unknown period reads "Coverage period: not reported by the source"
