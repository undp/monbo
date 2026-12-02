## ADDED Requirements

### Requirement: A report belongs to one analysis run

Every PDF the report page renders (the preview, the complete report, each PDF of the separated
reports and of a large report's ZIP) SHALL be rendered for the analysis run of the results it
shows, and SHALL receive that run's ID and instant. Two PDFs rendered from the same run SHALL carry
the same ID, whatever farms or layers they include. A PDF rendered for one run SHALL NOT be reused
after a new analysis. The report ZIPs SHALL carry the run's ID in their ZIP comment; their file
names SHALL stay as "Report downloads are named for Monbo" states.

#### Scenario: Preview and download of the same run

- **WHEN** the user renders the preview, then downloads the complete report and the separated
  reports of the same analysis
- **THEN** every render request carries the same run ID

#### Scenario: A new analysis

- **WHEN** the user downloads the report, runs a new analysis on the same farms and layers, and
  downloads the report again
- **THEN** the second report is rendered again, with the new run's ID

#### Scenario: ZIP comment

- **WHEN** the user downloads the separated reports, or a large report's ZIP
- **THEN** the ZIP is still saved as `monbo-reports.zip`, and its comment holds the run's ID
