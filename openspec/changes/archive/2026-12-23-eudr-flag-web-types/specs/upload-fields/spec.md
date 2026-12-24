## ADDED Requirements

### Requirement: The web's EUDR fallback matches the API's default configuration

The web SHALL take a country's EUDR fields from the effective `eudr` of its fields (`GET /fields`). While the fields are `null` (loading or failed), every part that shows the EUDR mark SHALL use the default configuration's EUDR fields: `producer`, `coordinates`, `productionDate`, `production` and `cropType`. A web test SHALL check that this fallback equals the fields with `eudr: true` in the API's default configuration fixture (`src/test/fixtures/defaultUploadFields.json`).

#### Scenario: The default changes on one side only

- **WHEN** the API's default marks another field for the EUDR, or the web's fallback lists another one, without the other side changing
- **THEN** the web parity test fails

#### Scenario: A loaded country

- **WHEN** CO's fields mark `region` with `eudr: true` and `cropType` with `eudr: false`
- **THEN** the web's EUDR fields for CO include `region` and not `cropType`
