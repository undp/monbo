## ADDED Requirements

### Requirement: The ten EUDR farms keep their meaning under a non-default upload configuration

The acceptance suites SHALL also run the ten regression farms of `regression_farms.xlsx`, declared in Colombia, with an upload configuration for Colombia that differs from the default: a new required text field «Certificación RFA» / "RFA certification" (key `cert_rfa`, in the report) and the base field `region` disabled. The configuration SHALL be one stored `fields.json` fixture; the web SHALL read it as `GET /fields?country=CO` answers it, from a copy that an API test keeps equal to that answer.

The API SHALL answer `POST /farms/parse` for those farms:

- with 400, naming the farm and `cert_rfa`, when a farm lacks the field;
- with 200 when every farm carries it: each farm's `attributes` holds only its `cert_rfa` value, its `region` is null although the Excel has one, and every other value equals what the default configuration parses for the same rows (F04 keeps its declared 4 ha and F05 its assumed 4 ha).

The web SHALL render the report of the same farms with that configuration, with GFW, TMF and IDEAM and the threshold at 0 %, such that each farm sheet keeps the Deforestación card it has with the default configuration, its country alert and its area line; F10 stays out of every page; each sheet prints «Certificación RFA» with the farm's value; and no sheet prints a region.

The meaning of the ten cases under the default configuration, and their expected results, SHALL NOT change.

#### Scenario: A farm without the required new field

- **WHEN** the ten farms are posted to `POST /farms/parse` with Colombia's acceptance configuration and no `cert_rfa`
- **THEN** the API answers 400 naming F01 and `cert_rfa`

#### Scenario: The configuration changes only the configurable fields

- **WHEN** the ten farms are posted with Colombia's acceptance configuration and a `cert_rfa` value each
- **THEN** each parsed farm carries its `cert_rfa`, a null region, and otherwise the same values as under the default configuration, including F04's declared and F05's assumed 4 ha

#### Scenario: The report under the acceptance configuration

- **WHEN** the web renders the report of the ten farms in Spanish with the acceptance configuration
- **THEN** each farm sheet has the same Deforestación card as with the default configuration, the same country alert and area line, «Certificación RFA» with its value and no region, and no page mentions F10

#### Scenario: The configuration falls back silently to the default

- **WHEN** the acceptance `fields.json` fixture becomes invalid, so the API serves the default configuration for Colombia
- **THEN** the API acceptance test fails because `GET /fields?country=CO` no longer lists `cert_rfa`

#### Scenario: The web copy of the configuration drifts

- **WHEN** the web's copy of the acceptance configuration differs from what `GET /fields?country=CO` answers for the stored fixture
- **THEN** an API test fails and names the command that regenerates the copy
