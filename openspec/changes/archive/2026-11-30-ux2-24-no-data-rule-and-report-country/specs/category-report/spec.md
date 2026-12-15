## ADDED Requirements

### Requirement: The report names the countries

The report's cover SHALL show the country of origin by its name in the report's language
("Colombia", "Costa Rica"), and each farm sheet SHALL show its country by name next to its region.
A country code the app doesn't know SHALL be shown as uploaded.

#### Scenario: A Colombian report

- **WHEN** a Spanish report is generated for farms of CO
- **THEN** the cover reads "País de origen: Colombia" and each sheet "Colombia / {region}"

#### Scenario: An unknown code

- **WHEN** a farm's country is "XX"
- **THEN** its sheet shows "XX"
