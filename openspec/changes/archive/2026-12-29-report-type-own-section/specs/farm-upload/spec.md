## MODIFIED Requirements

### Requirement: The upload step offers the country's report types

When the selected country has more than one report type, the upload page of both stages SHALL show, above the upload methods' section «¿Cómo tienes tus polígonos o puntos?», a section of its own titled «¿Qué tipo de informe quieres generar?» ("Which type of report do you want to create?"), with the subtitle «Define qué datos pide la plantilla y qué muestra el PDF.» ("It sets which data the template asks for and what the PDF shows."). The section SHALL hold a select labelled «Tipo de informe» ("Report type") listing the country's reports by name in the page language, in the order `GET /reports` gives them (the built-in report first), with the chosen report selected and the chosen report's description, when it has one, as the select's helper text. The methods' section SHALL NOT contain the select. With one report, or while the reports are `null`, the page SHALL show neither the section nor the select. The select SHALL be disabled, and the section's content faded, when the step is. Where the upload step is embedded in another card instead of a page, it SHALL show the select first, above the methods.

Choosing a report SHALL make it the flow's chosen report (`report-types`, "The web keeps the chosen report"): the listed files SHALL be read again with its fields, drawn farms SHALL be checked again (`manual-farm-entry`, "A drawn farm is checked again when the fields change"), and the step's templates and examples SHALL follow its fields. Choosing it SHALL NOT clear the list.

#### Scenario: One report

- **WHEN** CO has only the EUDR report
- **THEN** the upload page shows no «¿Qué tipo de informe quieres generar?» section and no «Tipo de informe» select

#### Scenario: Two reports

- **WHEN** CO has EUDR and `organico` («Orgánico», description «Para certificación orgánica.»)
- **THEN** the upload page shows the section «¿Qué tipo de informe quieres generar?» before «¿Cómo tienes tus polígonos o puntos?», and inside it «Tipo de informe» with «Debida diligencia EUDR» selected and the EUDR description under it, whose options are «Debida diligencia EUDR» and «Orgánico», in that order

#### Scenario: The methods card no longer holds the select

- **WHEN** CO has two reports
- **THEN** the section «¿Cómo tienes tus polígonos o puntos?» has no «Tipo de informe» select

#### Scenario: Choosing a report

- **WHEN** the user chooses «Orgánico» with an Excel listed
- **THEN** the select shows «Orgánico» and «Para certificación orgánica.», the Excel is read again with `organico`'s fields, and the list keeps the Excel

#### Scenario: English

- **WHEN** the page is in English and CO has two reports
- **THEN** the section is titled "Which type of report do you want to create?", the select is labelled "Report type" and its options use the reports' English names
