## ADDED Requirements

### Requirement: The upload step offers the country's report types

When the selected country has more than one report type, the upload step of both stages SHALL show, above the upload methods, a select labelled «Tipo de informe» ("Report type") listing the country's reports by name in the page language, in the order `GET /reports` gives them (the built-in report first), with the chosen report selected and the chosen report's description, when it has one, as the select's helper text. With one report, or while the reports are `null`, the step SHALL NOT show the select. The select SHALL be disabled when the step is.

Choosing a report SHALL make it the flow's chosen report (`report-types`, "The web keeps the chosen report"): the listed files SHALL be read again with its fields, drawn farms SHALL be checked again (`manual-farm-entry`, "A drawn farm is checked again when the fields change"), and the step's templates and examples SHALL follow its fields. Choosing it SHALL NOT clear the list.

#### Scenario: One report

- **WHEN** CO has only the EUDR report
- **THEN** the upload step shows no «Tipo de informe» select

#### Scenario: Two reports

- **WHEN** CO has EUDR and `organico` («Orgánico», description «Para certificación orgánica.»)
- **THEN** the upload step shows «Tipo de informe» with «Debida diligencia EUDR» selected and the EUDR description under it, and its options are «Debida diligencia EUDR» and «Orgánico», in that order

#### Scenario: Choosing a report

- **WHEN** the user chooses «Orgánico» with an Excel listed
- **THEN** the select shows «Orgánico» and «Para certificación orgánica.», the Excel is read again with `organico`'s fields, and the list keeps the Excel

#### Scenario: English

- **WHEN** the page is in English and CO has two reports
- **THEN** the select is labelled "Report type" and its options use the reports' English names
