## ADDED Requirements

### Requirement: The form's numbers are positive and finite

The manual farm form SHALL mark the production quantity, and a point's area, with «Debe ser un número positivo y finito» / "Must be a positive, finite number" when the value read is 0, negative or not finite, and SHALL NOT add the farm.

#### Scenario: An overflowing area

- **WHEN** the user types 400 nines as a point's area
- **THEN** the area field shows «Debe ser un número positivo y finito» and the farm is not added

#### Scenario: Zero

- **WHEN** the user types `0` as the production quantity
- **THEN** the field shows «Debe ser un número positivo y finito»
