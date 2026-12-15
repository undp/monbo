## MODIFIED Requirements

### Requirement: One notice sums up the validation

When a stage 1 validation finishes, the page SHALL open one notice that counts farms with the same
rule as the tabs: the farms ready (`VALID` or `VALID_MANUALLY`) and, when there are any, the farms to
review (`NOT_VALID`). With nothing to review it SHALL be a success notice, "Validación lista: <N>
listos"; otherwise an information notice, "Validación lista: <N> listos, <M> por revisar", so it
closes on its own like any information notice: the farms to review stay in the "Polígonos
inconsistentes" tab. A farm SHALL count once whatever number of inconsistencies it has. The notice
about earlier manual validations that need a new review SHALL stay a separate warning.

#### Scenario: A farm that overlaps two others

- **WHEN** a validation returns farm A overlapping B and C, and farm N valid
- **THEN** one information notice reads "Validación lista: 1 listo, 3 por revisar", not 4
  inconsistent polygons

#### Scenario: Nothing to review

- **WHEN** every farm of a validation is `VALID`
- **THEN** one success notice reads "Validación lista: 3 listos", and no notice says "Datos analizados
  correctamente"

#### Scenario: The notice does not follow the user to stage 2

- **WHEN** a validation leaves 4 farms to review, and the user does nothing for 6 seconds
- **THEN** the "Validación lista: 6 listos, 4 por revisar" notice has closed, so it no longer covers
  the stage 2 results table's footer row

#### Scenario: Dropped manual validations

- **WHEN** a validation drops 2 earlier manual validations
- **THEN** their notice is a warning and stays until the user closes it
