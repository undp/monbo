## REMOVED Requirements

### Requirement: The report lists the farms left out of the analysis

**Reason**: The user asked to remove the section: the farms the analysis left out are already
absent from the polygons the report page offers, so the PDF repeated what the reader already knows.

**Migration**: None. The analysis keeps leaving those farms out (`territorialAnalysisParams.excludedFarms`,
stage 2's banner names them); the report simply no longer lists them.

## ADDED Requirements

### Requirement: The report does not list the farms left out of the analysis

The report SHALL NOT have a section listing the farms the analysis left out, and its cover's index
SHALL NOT list one. A farm the analysis left out SHALL have no farm sheet and no map page, in the
single PDF and in every PDF of the separated reports and of a large report's ZIP.

#### Scenario: A self-intersecting farm

- **WHEN** 10 farms were uploaded, F10 crosses itself and the analysis left it out
- **THEN** no page of the report mentions F10, and the cover's index lists only the farm sheets,
  the methodology and the layers' scope and limits

#### Scenario: A large report's ZIP

- **WHEN** a large report is downloaded as a ZIP and the analysis left F10 out
- **THEN** no PDF of the ZIP mentions F10
