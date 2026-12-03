## ADDED Requirements

### Requirement: Each analysis is a run with its own ID

Every analysis that succeeds (the first one, a re-run of a draft, or a recalculation after a layer
changed) SHALL create a new analysis run: a random version 4 UUID and the instant the analysis
response arrived, both generated in the browser. The run SHALL be kept in the flow's state
together with the results it belongs to, and SHALL NOT be sent to or stored on the server. A new
analysis SHALL replace the run; dropping the results (an invalidated analysis or a new flow) SHALL
drop the run too. A failed or superseded analysis SHALL NOT create a run.

#### Scenario: Two analyses

- **WHEN** the user analyses the farms, goes back, changes the layers and analyses again
- **THEN** each analysis has its own run, and the second run's ID differs from the first

#### Scenario: Recalculation

- **WHEN** a layer changed after the analysis and the user re-runs it
- **THEN** the recalculated results come with a new run ID and the instant of the re-run

#### Scenario: Failed analysis

- **WHEN** the analysis request fails
- **THEN** no run is created, and an earlier run, if any, is unchanged

#### Scenario: New flow

- **WHEN** the user starts a new flow after an analysis
- **THEN** the run is dropped with the results
