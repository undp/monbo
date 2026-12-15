## ADDED Requirements

### Requirement: Every page of the report names its analysis

Every page of every PDF of the report (the complete report, each PDF of the separated reports and
of a large report's ZIP, and the preview), cover included, SHALL show the analysis ID in its footer
("ID del análisis: <ID>" / "Analysis ID: <ID>"), on one line, without hiding the page number or the
Monbo logo.

#### Scenario: Complete report

- **WHEN** the user downloads the complete report of an analysis with ID `3f0c…`
- **THEN** every page's footer reads "ID del análisis: 3f0c…"

#### Scenario: Two PDFs of the same analysis

- **WHEN** the user downloads the complete report and then the separated reports of the same
  analysis
- **THEN** every page of both carries the same analysis ID

### Requirement: The PDF's properties name its analysis

Every PDF of the report SHALL set its document properties: the title "Reporte de análisis
territorial" / "Territorial analysis report", a subject with the analysis ID ("ID del análisis:
<ID>"), the analysis ID as keywords, and "Monbo <version>" as creator, with the version that
`GET /config` reported.

#### Scenario: Properties of the complete report

- **WHEN** the user opens the properties of `monbo-report.pdf` of an analysis with ID `3f0c…`
  generated with Monbo 2.1.0
- **THEN** its subject reads "ID del análisis: 3f0c…", its keywords hold `3f0c…`, and its creator
  is "Monbo 2.1.0"
