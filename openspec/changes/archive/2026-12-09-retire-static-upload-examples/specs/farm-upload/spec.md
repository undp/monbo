## ADDED Requirements

### Requirement: Generated examples are not served as static files

The examples generated in the browser (card 1's Excel, card 3's Excel and card 2's GeoJSON) SHALL NOT be served from `public/`. Their versions with the default fields SHALL be kept as test fixtures, which the web and the API tests upload. The KML and the Shapefile examples SHALL stay served as static files.

#### Scenario: The old URL of an example

- **WHEN** someone requests `/files/examples/es/ejemplo-fincas-con-coordenadas.xlsx`
- **THEN** the app serves no file there

#### Scenario: The examples still upload in the API

- **WHEN** the API's tests run with `apps/web` available
- **THEN** the fixtures' Excel examples and GeoJSON, and the static KML and Shapefile, upload through `/farms/import` and `/farms/parse` without errors
