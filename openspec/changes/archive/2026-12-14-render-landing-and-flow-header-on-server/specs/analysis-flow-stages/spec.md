## ADDED Requirements

### Requirement: The flow header comes from the server

Every flow stage page SHALL render its flow header, with the stepper, on the server: the HTML the
server sends SHALL hold the stepper's three stages, without waiting for `GET /config` or for the
browser to read the selected country. Only the page's body SHALL wait for both. Without a selected
country, the page SHALL still send the user to the start page once the browser has read that there
is none.

#### Scenario: The stepper is in the HTML

- **WHEN** the server's HTML for `/polygons-validation/upload-data` is fetched without running
  scripts
- **THEN** it contains the stepper "Etapas del análisis" with "Validación", "Análisis territorial"
  and "Reporte"

#### Scenario: No country selected

- **WHEN** a user with no selected country opens `/territorial-analysis/layers`
- **THEN** the flow header shows, the page's body doesn't, and the browser goes to the start page
