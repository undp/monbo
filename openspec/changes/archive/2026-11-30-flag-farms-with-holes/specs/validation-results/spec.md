## MODIFIED Requirements

### Requirement: The status says what the farm needs

The Estado column SHALL show one status per farm, chosen in this order, each with its own action:
1. **a geometry error:** the farm has an inconsistency other than `overlap` (`invalid_geometry`, `empty_polygon` or `polygon_with_holes`). The status SHALL say the error in words (for example, that the polygon crosses itself, or that it has holes) and offer "Ver error", which opens the error's explanation.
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

#### Scenario: A polygon with holes

- **WHEN** CO-008 has a `polygon_with_holes` inconsistency
- **THEN** its status reads "El polígono tiene huecos" ("The polygon has holes" in English), with "Ver error", it is listed in "Polígonos inconsistentes", and it is counted in the geometry error card

#### Scenario: Undoing from the row

- **WHEN** CO-007 is validated manually and the user presses its "Deshacer"
- **THEN** CO-007 is `NOT_VALID` again, it is listed in "Polígonos inconsistentes", and the page says
  "CO-007 volvió a Polígonos inconsistentes"

#### Scenario: A ready farm

- **WHEN** a farm is `VALID`
- **THEN** its status is "Listo" and it offers no action

### Requirement: A geometry error can't be validated manually

"Ver error" on a farm with a geometry error SHALL open an informational modal with the polygon on a map. The modal SHALL NOT offer manual validation, since such a polygon is never analysed. When a farm has both a geometry error and an overlap, the geometry error SHALL decide its status. A manual validation from an earlier validation SHALL NOT come back to a farm that now has a geometry error.

The modal SHALL explain the error in the UI's language. When the API's reason ends with the error's location (`[x y]`, longitude then latitude, within ±180 and ±90), the explanation SHALL give that place as a latitude and a longitude ("Los bordes se cruzan en lat. -0,25; long. -76,35."), and the map SHALL mark it. An error without a reason, such as `polygon_with_holes`, SHALL be explained in words and SHALL NOT mark a place. The API's raw reason SHALL NOT be printed in the explanation; it MAY be offered inside a closed "Mensaje del sistema" disclosure. When the farms came from the flow's upload list, the modal SHALL offer "Corregir y volver a subir", which opens the stage 1 upload list.

#### Scenario: Reviewing an empty polygon

- **WHEN** the user opens "Ver error" on a farm with an `empty_polygon` inconsistency
- **THEN** the modal explains the problem and has no control to validate the farm

#### Scenario: Reviewing a polygon with holes

- **WHEN** the user opens "Ver error" on a farm with a `polygon_with_holes` inconsistency
- **THEN** the modal names the inconsistency "Polígono con huecos", explains that the polygon has holes, marks no place, shows no "Mensaje del sistema", and has no control to validate the farm

#### Scenario: A located self-intersection

- **WHEN** a farm's reason is "Self-intersection[-76.35 -0.25]" and the user opens "Ver error"
- **THEN** the modal reads "Los bordes se cruzan en lat. -0,25; long. -76,35.", the map marks that
  point, and "Self-intersection" shows only inside the closed "Mensaje del sistema"

#### Scenario: Going back to fix the file

- **WHEN** the farms came from the upload list and the user presses "Corregir y volver a subir"
- **THEN** the browser opens `/polygons-validation/upload-data` with the list kept

#### Scenario: A validated farm that now has holes

- **WHEN** a farm validated manually over an overlap is validated again and now also has a `polygon_with_holes` inconsistency
- **THEN** its status is the geometry error, not "Validado manualmente"
