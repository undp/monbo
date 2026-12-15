## ADDED Requirements

### Requirement: Deployed environments flag any deforestation

The dev and prod deployments SHALL set the API's `DEFORESTATION_THRESHOLD_PERCENTAGE` to 0, so that any finding above 0 in a layer of a category without its own threshold is flagged. The Terraform default of `deforestation_threshold_percentage` and the API's `.env.template` SHALL also be 0. The overlap threshold SHALL NOT change.

#### Scenario: Dev and prod

- **WHEN** the `apps` stack is planned with `envs/dev.tfvars` or `envs/prod.tfvars`
- **THEN** the API Container App gets `DEFORESTATION_THRESHOLD_PERCENTAGE=0` and `OVERLAP_THRESHOLD_PERCENTAGE=1`

#### Scenario: Published threshold

- **WHEN** the API of a deployed environment answers `GET /config`
- **THEN** `deforestationThresholdPercentage` is 0

#### Scenario: Any loss is flagged

- **WHEN** the threshold is 0 and a farm's result for a deforestation layer is `0.0001`
- **THEN** the result is `flagged`, and a result of `0` is `ok`
