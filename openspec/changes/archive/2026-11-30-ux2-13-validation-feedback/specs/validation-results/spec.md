## MODIFIED Requirements

### Requirement: The status says what the farm needs

The Estado column SHALL show one status per farm, chosen in this order, each with its own action:
1. **a geometry error:** the farm has an `invalid_geometry` or `empty_polygon` inconsistency. The status SHALL say the error in words (for example, that the polygon crosses itself) and offer "Ver error", which opens the error's explanation.
2. **"Validado manualmente":** the farm's status is `VALID_MANUALLY`. It SHALL offer "Deshacer", which sets the farm back to `NOT_VALID` from the row, moves it to "Polígonos inconsistentes" and says "<ID> volvió a Polígonos inconsistentes".
3. **an overlap:** the farm is `NOT_VALID` with at least one `overlap`. With one neighbour, the status SHALL say "Se superpone con <neighbour ID>"; the overlap's area is in its review, so the status stays short. With more, it SHALL say "Se superpone con <N> polígonos". It SHALL offer "Validar manualmente", which opens its overlaps.
4. **"Listo":** any other farm. It SHALL offer no action.

Each action SHALL be named with its farm for assistive technology ("Validar manualmente CO-003", "Ver el error de CO-005", "Deshacer la validación manual de CO-007"). Pressing a row outside its action SHALL open the farm's detail, as today.

#### Scenario: One neighbour

- **WHEN** CO-003 overlaps only CO-006, by 0.12 ha
- **THEN** CO-003's status reads "Se superpone con CO-006", with "Validar manualmente"

#### Scenario: Two neighbours

- **WHEN** CO-007 overlaps CO-002 and CO-009
- **THEN** CO-007's status reads "Se superpone con 2 polígonos", with "Validar manualmente"

#### Scenario: A self-crossing polygon

- **WHEN** CO-005 has an `invalid_geometry` inconsistency for a self-intersection
- **THEN** its status names the self-intersection, with "Ver error"

#### Scenario: Undoing from the row

- **WHEN** CO-007 is validated manually and the user presses its "Deshacer"
- **THEN** CO-007 is `NOT_VALID` again, it is listed in "Polígonos inconsistentes", and the page says
  "CO-007 volvió a Polígonos inconsistentes"

#### Scenario: A ready farm

- **WHEN** a farm is `VALID`
- **THEN** its status is "Listo" and it offers no action

### Requirement: Reviewing a farm's overlaps

"Validar manualmente" on an overlapping farm SHALL open one modal for that farm, listing **every** overlap it has. The modal SHALL show:
- a map with the farm, each neighbour and each overlapping area;
- one line per neighbour, with the neighbour's ID, the overlap's area and percentage, and its criticality;
- one control that validates the farm manually.

Checking the control SHALL set the farm's status to `VALID_MANUALLY`: its row SHALL then read "Validado manualmente" and the farm SHALL move to "Polígonos válidos", with a notice "<ID> pasó a Polígonos válidos". Unchecking it SHALL set the farm back to `NOT_VALID`, move it back to "Polígonos inconsistentes", with a notice "<ID> volvió a Polígonos inconsistentes". The modal SHALL stay open while the farm changes tab. The control SHALL change only that farm: a neighbour is validated from its own row. The status SHALL change in the browser's flow state only, as today.

#### Scenario: Validating a farm with two neighbours

- **WHEN** the user opens "Validar manualmente" on CO-007, which overlaps CO-002 and CO-009, and checks the control
- **THEN** the modal lists both overlaps, CO-007 reads "Validado manualmente" and moves to "Polígonos válidos" with the notice "CO-007 pasó a Polígonos válidos", and CO-002 and CO-009 keep their own status

#### Scenario: Undoing a manual validation

- **WHEN** the modal of a farm validated manually is open and the user unchecks the control
- **THEN** the farm reads "Se superpone con …" again, back in "Polígonos inconsistentes"

### Requirement: A geometry error can't be validated manually

"Ver error" on a farm with a geometry error SHALL open an informational modal with the polygon on a map. The modal SHALL NOT offer manual validation, since such a polygon can't be analysed. When a farm has both a geometry error and an overlap, the geometry error SHALL decide its status.

The modal SHALL explain the error in the UI's language. When the API's reason ends with the error's location (`[x y]`, longitude then latitude, within ±180 and ±90), the explanation SHALL give that place as a latitude and a longitude ("Los bordes se cruzan en lat. -0,25; long. -76,35."), and the map SHALL mark it. The API's raw reason SHALL NOT be printed in the explanation; it MAY be offered inside a closed "Mensaje del sistema" disclosure. When the farms came from the flow's upload list, the modal SHALL offer "Corregir y volver a subir", which opens the stage 1 upload list.

#### Scenario: Reviewing an empty polygon

- **WHEN** the user opens "Ver error" on a farm with an `empty_polygon` inconsistency
- **THEN** the modal explains the problem and has no control to validate the farm

#### Scenario: A located self-intersection

- **WHEN** a farm's reason is "Self-intersection[-76.35 -0.25]" and the user opens "Ver error"
- **THEN** the modal reads "Los bordes se cruzan en lat. -0,25; long. -76,35.", the map marks that
  point, and "Self-intersection" shows only inside the closed "Mensaje del sistema"

#### Scenario: Going back to fix the file

- **WHEN** the farms came from the upload list and the user presses "Corregir y volver a subir"
- **THEN** the browser opens `/polygons-validation/upload-data` with the list kept

### Requirement: The results texts are translated

Every text of the results table, its tabs, its statuses and their actions, its notices, the overlap modal and the geometry error modal SHALL exist in Spanish and English.

#### Scenario: English results

- **WHEN** the user views the results in English
- **THEN** the tabs, columns, statuses, "Validate manually", "See error", "Undo" and "Add more polygons" are in English

## ADDED Requirements

### Requirement: One notice sums up the validation

When a stage 1 validation finishes, the page SHALL open one notice that counts farms with the same
rule as the tabs: the farms ready (`VALID` or `VALID_MANUALLY`) and, when there are any, the farms to
review (`NOT_VALID`). With nothing to review it SHALL be a success notice, "Validación lista: <N>
listos"; otherwise a warning, "Validación lista: <N> listos, <M> por revisar". A farm SHALL count once
whatever number of inconsistencies it has. The notice about earlier manual validations that need a
new review SHALL stay a separate warning.

#### Scenario: A farm that overlaps two others

- **WHEN** a validation returns farm A overlapping B and C, and farm N valid
- **THEN** one notice reads "Validación lista: 1 listo, 3 por revisar", not 4 inconsistent polygons

#### Scenario: Nothing to review

- **WHEN** every farm of a validation is `VALID`
- **THEN** one success notice reads "Validación lista: 3 listos", and no notice says "Datos analizados
  correctamente"
