## MODIFIED Requirements

### Requirement: Every page of the report names its analysis

Every page of every PDF of the report (the complete report, each PDF of the separated reports and
of a large report's ZIP, and the preview) SHALL show the analysis ID. The cover SHALL show it at its
top right ("ANÁLISIS N° <ID>" / "ANALYSIS NO. <ID>"). Every other page SHALL show it in its footer,
under "Página X de Y" / "Page X of Y", as "ID del análisis: <ID>" / "Analysis ID: <ID>" on one line;
the footer SHALL show nothing else (no "Análisis realizado por" and no logo).

#### Scenario: Complete report

- **WHEN** the user downloads the complete report of an analysis with ID `3f0c…`
- **THEN** the cover reads "ANÁLISIS N° 3f0c…" and every other page's footer reads "Página X de Y" and "ID del análisis: 3f0c…", and nothing else

#### Scenario: Two PDFs of the same analysis

- **WHEN** the user downloads the complete report and then the separated reports of the same
  analysis
- **THEN** every page of both carries the same analysis ID
