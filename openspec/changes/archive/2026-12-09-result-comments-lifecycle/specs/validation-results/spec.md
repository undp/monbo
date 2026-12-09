## ADDED Requirements

### Requirement: Removing a farm discards its comment

Removing a farm (see "A farm can be removed from the results") SHALL drop that farm's result
comment and keep every other farm's comment. When the farm has a comment, the "¿Quitar <ID>?"
confirmation SHALL add, after its description, "También se descarta su comentario." ("Its comment
is discarded too." in English). Without a comment the confirmation SHALL read as before.
Cancelling SHALL keep the comment.

#### Scenario: Removing a farm with a comment

- **WHEN** CO-0002 and CO-0005 have a comment and the user presses "Quitar" on CO-0002
- **THEN** the confirmation ends with "También se descarta su comentario."

#### Scenario: Confirming

- **WHEN** the user confirms
- **THEN** CO-0002 has no comment, and CO-0005 keeps its comment through the recalculation that
  follows

#### Scenario: A farm without a comment

- **WHEN** the user presses "Quitar" on a farm without a comment
- **THEN** the confirmation does not mention comments

#### Scenario: Cancelling

- **WHEN** the user presses "Quitar" on CO-0002 and then "Cancelar"
- **THEN** CO-0002 keeps its comment
