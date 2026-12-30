## ADDED Requirements

### Requirement: Results use the loaded farms' report

The results of both stages, the farm details, the Excel and GeoJSON exports and every PDF SHALL use the fields of the report the loaded farms were parsed with (`report-types`, "Uploads send the chosen report"), not the report chosen afterwards. Wherever `validation-results`, `territorial-analysis`, `results-export`, `report-generation` or `category-report` speak of the selected country's upload fields for loaded farms or their results, that SHALL mean this report's fields. When no report was recorded, it SHALL be the built-in report. When the recorded report is no longer among the selected country's reports, the fields SHALL be `null`, and each capability SHALL fall back to the default configuration's behaviour as it does while the fields are `null`.

#### Scenario: A report chosen after the analysis

- **WHEN** the farms were parsed with `organico`, whose custom field `cert_org` is in the report, and the user then chooses EUDR on the stage 2 upload page without pressing "Elegir capas"
- **THEN** the farm details, the exports and the report still print `cert_org`, and EUDR's fields are not used

#### Scenario: No report recorded

- **WHEN** the farms were parsed while the reports had not loaded, and the reports then load
- **THEN** the results use the built-in report's fields

#### Scenario: The report is gone

- **WHEN** the farms were parsed with `organico` and the country's reports, loaded again for a new tab of the same flow, no longer include it
- **THEN** the results use the default configuration's behaviour
