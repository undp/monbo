## ADDED Requirements

### Requirement: A farm can be removed from the results

The overlap modal and the geometry error modal SHALL offer "Quitar" for the farm they review. Pressing
it SHALL ask for a confirmation, "¿Quitar <ID>?", whose destructive answer is not the flow's blue.
Confirming SHALL, in the browser's flow state only and without calling the API:
- remove the farm from the loaded farms and from the flow's upload list, which SHALL still be the
  list the remaining farms came from;
- remove the farm's result and every inconsistency it is part of;
- set every remaining farm that is no longer part of any inconsistency to `VALID`, and keep the
  status of every other farm;
- when territorial analysis results exist, mark the analysis outdated, as when a layer changes;
- close the modal and say "<ID> se quitó de la lista".

Cancelling SHALL change nothing. When the upload list changed since the farms were loaded from it,
the removal SHALL leave the list as it is.

#### Scenario: Removing one side of an overlap

- **WHEN** CO-003 overlaps only CO-006, CO-006 also overlaps CO-007, and the user removes CO-003 from
  its overlap modal
- **THEN** CO-003 leaves the results and the upload list, and CO-006 reads "Se superpone con CO-007"

#### Scenario: The overlap was the only problem

- **WHEN** CO-001 overlaps only CO-002 and the user removes CO-002
- **THEN** CO-001 reads "Listo" in "Polígonos válidos"

#### Scenario: Removing a farm with a geometry error

- **WHEN** the user removes CO-005 from its geometry error modal and confirms
- **THEN** CO-005 leaves the results, and the inconsistent tab's count goes down by one

#### Scenario: An analysis already ran

- **WHEN** a territorial analysis exists and the user removes a farm in stage 1
- **THEN** the analysis is marked outdated, and the layers page re-runs it with the remaining farms

#### Scenario: Cancelling

- **WHEN** the user presses "Quitar" and then "Cancelar"
- **THEN** the farm stays, with its status

### Requirement: The review modals show their headers whole

The overlap modal's and the geometry error modal's table headers SHALL wrap onto more lines instead
of being cut, so "Superficie superpuesta" reads whole.

#### Scenario: The overlap modal's headers

- **WHEN** the user opens the overlaps of a farm
- **THEN** every column header, "Superficie superpuesta" included, reads whole
