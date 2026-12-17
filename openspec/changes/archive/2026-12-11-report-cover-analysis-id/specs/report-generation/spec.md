## MODIFIED Requirements

### Requirement: Every page of the report names its analysis

Every page of every PDF of the report (the complete report, each PDF of the separated reports and
of a large report's ZIP, and the preview) SHALL show the analysis ID. The cover SHALL show it at the
top left of its navy block, as the line above the title ("ID DE ANÁLISIS <ID>" / "ANALYSIS ID
<ID>"), not over the photo. Every other page SHALL show it in its footer, under "Página X de Y" /
"Page X of Y", as "ID de análisis: <ID>" / "Analysis ID: <ID>" on one line; the footer SHALL show
nothing else (no "Análisis realizado por" and no logo).

#### Scenario: Complete report

- **WHEN** the user downloads the complete report of an analysis with ID `3f0c…`
- **THEN** the cover reads "ID DE ANÁLISIS 3f0c…" and every other page's footer reads "Página X de Y" and "ID de análisis: 3f0c…", and nothing else

#### Scenario: The cover's ID on the navy block

- **WHEN** the user opens the cover of any report
- **THEN** the ID line is below the photo, on the navy block, and above the title "Reporte de análisis territorial"

#### Scenario: Two PDFs of the same analysis

- **WHEN** the user downloads the complete report and then the separated reports of the same
  analysis
- **THEN** every page of both carries the same analysis ID

### Requirement: The PDF's properties name its analysis

Every PDF of the report SHALL set its document properties: the title "Reporte de análisis
territorial" / "Territorial analysis report", a subject with the analysis ID ("ID de análisis:
<ID>" / "Analysis ID: <ID>"), the analysis ID as keywords, and "Monbo <version>" as creator, with
the version that `GET /config` reported.

#### Scenario: Properties of the complete report

- **WHEN** the user opens the properties of `monbo-report.pdf` of an analysis with ID `3f0c…`
  generated with Monbo 2.1.0
- **THEN** its subject reads "ID de análisis: 3f0c…", its keywords hold `3f0c…`, and its creator
  is "Monbo 2.1.0"
