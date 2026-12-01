## MODIFIED Requirements

### Requirement: Configuration endpoint

The API SHALL serve `GET /config` without authentication. It SHALL return `overlapThresholdPercentage` and `deforestationThresholdPercentage` as numbers, reflecting the API's current environment, and `monboVersion`, the deployed Monbo version as a string, equal to the version `GET /health` reports and to the version in `apps/api/pyproject.toml`. The response SHALL have a declared response model, with every field required in the OpenAPI.

#### Scenario: Thresholds published

- **WHEN** the API runs with `OVERLAP_THRESHOLD_PERCENTAGE=1` and `DEFORESTATION_THRESHOLD_PERCENTAGE=2`
- **THEN** `GET /config` returns `overlapThresholdPercentage: 1.0` and `deforestationThresholdPercentage: 2.0`

#### Scenario: Defaults

- **WHEN** neither variable is set
- **THEN** `GET /config` returns both thresholds as 0

#### Scenario: Monbo version published

- **WHEN** `apps/api/pyproject.toml` declares version `2.0.1`
- **THEN** `GET /config` returns `monboVersion: "2.0.1"`, the same value as `GET /health`'s `version`
