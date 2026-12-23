## MODIFIED Requirements

### Requirement: The PDF's properties name its analysis

Every PDF of the report SHALL set its document properties: the title "Reporte de análisis
territorial" / "Territorial analysis report", followed by " — " and the name of the report type the
farms were parsed with when it is known (see `category-report`, "The cover shows no results"), a subject with the analysis ID ("ID de análisis:
<ID>" / "Analysis ID: <ID>"), the analysis ID as keywords, and "Monbo <version>" as creator, with
the version that `GET /config` reported.

#### Scenario: Properties of the complete report

- **WHEN** the user opens the properties of `monbo-report.pdf` of an analysis with ID `3f0c…`
  generated with Monbo 2.1.0
- **THEN** its subject reads "ID de análisis: 3f0c…", its keywords hold `3f0c…`, and its creator
  is "Monbo 2.1.0"

#### Scenario: Title with the report type

- **WHEN** the farms were parsed with `organico` and the user opens the properties of the Spanish `monbo-report.pdf`
- **THEN** its title reads "Reporte de análisis territorial — Orgánico", and so does the title of a large report's summary PDF
