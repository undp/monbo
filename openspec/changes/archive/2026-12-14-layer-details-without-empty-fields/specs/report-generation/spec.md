## ADDED Requirements

### Requirement: The report shows only what is known about a layer

A layer's scope page SHALL list, in this order, its coverage, source, resolution, coverage period,
update frequency, dataset version and dataset release date, then its references and its
considerations. The resolution SHALL be built from `pixelSize` ("30 × 30 m", with the report
language's decimal separator). A coverage, source, update frequency or coverage period that is
unknown or blank SHALL be left out, with its label, instead of printing "N/D"; the references and
the considerations SHALL be left out, with their titles, when there are none. The dataset version
and release date SHALL keep reading "No informada por la fuente" when unknown, a statement of
traceability. The methodology's layers table SHALL print the resolution from `pixelSize` and "—"
for an unknown source or period. No layer field of the report SHALL print "N/D". The report SHALL
NOT print a content date or a free-text publication date.

#### Scenario: Colombia's agricultural frontier

- **WHEN** the report includes a layer with coverage "Colombia", no source, no update frequency,
  no years, no coverage dates, no references, no considerations and `pixelSize` 30
- **THEN** its scope page shows "Cobertura Colombia", "Resolución 30 × 30 m", "Versión del dataset
  No informada por la fuente" and "Fecha de publicación del dataset No informada por la fuente",
  and no "Fuente", "Período de cobertura", "Referencias", "Consideraciones" or "N/D"

#### Scenario: GFW with every field

- **WHEN** GFW has a source, the period 2021–2023, the version "GFC-2023-v1.11", two references
  and considerations
- **THEN** its scope page shows each of them, with "Resolución 30 × 30 m" and "Período de
  cobertura 2021–2023"

## MODIFIED Requirements

### Requirement: The report labels each layer with its coverage period

The report SHALL label every layer with its coverage period, as the territorial-analysis requirement
"Every layer is labelled with its coverage period" defines it: under the layer's name in each farm
sheet's results, in the period column of the methodology's layers table, and in a "Período de
cobertura" row of the layer's scope page. It SHALL NOT print a layer's `baseline` and
`comparedAgainst` years as its period. Each layer SHALL be named with its labels as the
territorial-analysis requirement "A layer's short name carries its coverage years" defines them
("Global Forest Watch (GFW 2021–2023)"), so the years in a layer's name and in its period are the
same. A layer without a coverage period (no years and no coverage dates) SHALL have no period line
in the farm sheet, "—" in the layers table and no "Período de cobertura" row in its scope page,
never "N/D".

#### Scenario: GFW and TMF in Colombia

- **WHEN** a report is built for a farm in CO with GFW and TMF, both with `periodStart`
  "2021-01-01" and `periodEnd` "2023-12-31"
- **THEN** the farm sheet, the layers table and both scope pages label them "2021–2023", the farm
  sheet reads "Global Forest Watch (GFW 2021–2023)" above "2021–2023", and "2020" appears in no
  layer label or period of the report

#### Scenario: A layer without coverage dates

- **WHEN** the report includes IDEAM with `baseline` 2020, `comparedAgainst` 2023 and no coverage
  dates
- **THEN** its farm-sheet row reads "Período de cobertura: no informado por la fuente", its cell in
  the layers table and its scope-page row read "No informado por la fuente"

#### Scenario: English report

- **WHEN** the same report is built in English
- **THEN** the unknown period reads "Coverage period: not reported by the source"

#### Scenario: A layer of a non-temporal category

- **WHEN** the report includes Colombia's agricultural frontier layer, which has no years and no
  coverage dates
- **THEN** its farm-sheet row has no period line, its period cell in the layers table reads "—",
  its scope page has no "Período de cobertura" row, and "N/D" and "2026" appear nowhere for it
