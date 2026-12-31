## ADDED Requirements

### Requirement: The analysis bounds the layers of one request

`POST /layer_analysis/analyze` SHALL accept at most **100** layer ids in `maps`, answering
422 over it with the bound stated as `maxItems` in the OpenAPI schema. Within it, the
layers analysed and their results SHALL be exactly what they are today.

#### Scenario: Too many layers

- **WHEN** `/layer_analysis/analyze` receives 101 layer ids
- **THEN** the response is 422 and no analysis runs
