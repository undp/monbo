## ADDED Requirements

### Requirement: Removing a farm discards its justification

Removing a farm (see "A farm can be removed from the results") SHALL drop that farm's result
justification and keep every other farm's justification. When the farm has a justification, the "¿Quitar <ID>?"
confirmation SHALL add, after its description, "También se descarta su justificación." ("Its justification
is discarded too." in English). Without a justification the confirmation SHALL read as before.
Cancelling SHALL keep the justification.

#### Scenario: Removing a farm with a justification

- **WHEN** CO-0002 and CO-0005 have a justification and the user presses "Quitar" on CO-0002
- **THEN** the confirmation ends with "También se descarta su justificación."

#### Scenario: Confirming

- **WHEN** the user confirms
- **THEN** CO-0002 has no justification, and CO-0005 keeps its justification through the recalculation that
  follows

#### Scenario: A farm without a justification

- **WHEN** the user presses "Quitar" on a farm without a justification
- **THEN** the confirmation does not mention justifications

#### Scenario: Cancelling

- **WHEN** the user presses "Quitar" on CO-0002 and then "Cancelar"
- **THEN** CO-0002 keeps its justification

## REMOVED Requirements

### Requirement: Removing a farm discards its comment

**Reason**: Replaced by "Removing a farm discards its justification", in the words the interface now uses.

**Migration**: None. No data is stored.
