## ADDED Requirements

### Requirement: The summary cards explain "sin dato"

A category's summary card SHALL show how many farms have findings and how many are "sin dato".
When at least one farm is "sin dato", that count SHALL be a control with a hint that states the
rule (a farm is "sin dato" in a category when none of its layers flags it and at least one has no
result for it) and lists the IDs of those farms, at most 10, followed by how many more there are.

#### Scenario: Two layers free, one without data

- **WHEN** F07 is "Libre" in two deforestation layers and has no result in the third, and the user
  points at or focuses "1 sin dato"
- **THEN** the hint states the rule and lists "F07"

#### Scenario: Many farms without data

- **WHEN** 25 farms are "sin dato" in a category
- **THEN** the hint lists 10 IDs and "y 15 más"
