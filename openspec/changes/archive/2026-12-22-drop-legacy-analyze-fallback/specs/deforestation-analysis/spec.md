## MODIFIED Requirements

### Requirement: The analysis routes live under `/layer_analysis`

The analysis SHALL be served at `POST /layer_analysis/analyze`, `POST /layer_analysis/generate-image` and `GET /layer_analysis/tiles/{country}/{map_id}/dynamic/{z}/{x}/{y}.png`. The routes they replace under `/deforestation_analysis` SHALL NOT be served, not even as hidden aliases, and a request to any of them SHALL get 404.

#### Scenario: The old analysis route

- **WHEN** a client posts an analysis body to `/deforestation_analysis/analize`
- **THEN** the response is 404

#### Scenario: The old image route

- **WHEN** a client posts an image request to `/deforestation_analysis/generate-image`
- **THEN** the response is 404

#### Scenario: The old tile route

- **WHEN** a client requests `/deforestation_analysis/tiles/EC/1/dynamic/0/0/0.png`
- **THEN** the response is 404

#### Scenario: The regression tooling doesn't fall back to the old route

- **WHEN** `tests.regression.parity` posts an analysis to a deployed API whose
  `/layer_analysis/analyze` answers 404
- **THEN** the run fails with that error and posts nothing to `/deforestation_analysis/analize`
