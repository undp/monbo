## ADDED Requirements

### Requirement: Three tabs repeat the summary cards

The stage 1 results page (`/polygons-validation`) SHALL show three tabs above the results table,
named and counted like the three summary cards above them, in the same order: "Listos (<N>)",
"Superpuestos (<N>)" and "Con error de geometría (<N>)" ("Ready (<N>)", "Overlapping (<N>)" and
"With a geometry error (<N>)" in English). Each tab SHALL hold the farms its card counts: "Listos"
the farms whose status is `VALID` or `VALID_MANUALLY`; "Superpuestos" the `NOT_VALID` farms with at
least one overlap; "Con error de geometría" the `NOT_VALID` farms with a geometry inconsistency. A
farm with both an overlap and a geometry error SHALL be listed in both tabs, as it is counted in
both cards. Each tab's count SHALL equal its card's number and SHALL be the tab's total, not
narrowed by the search or the column filters. The tabs SHALL use the v2 look: sentence case, the
flow's blue for the selected tab and its indicator. The Excel download's sheets SHALL NOT change.

The selected tab SHALL be kept in the URL as `?status=ready`, `?status=overlap` or `?status=error`,
next to the search, and choosing a tab SHALL keep the search. Without a `status`, or with an
unknown one (such as the former `valid` and `inconsistent`), the page SHALL show "Superpuestos"
when it holds at least one farm, else "Con error de geometría" when it holds at least one, else
"Listos". A tab with no farm SHALL say so in the table: "No hay polígonos listos.", "No hay
polígonos superpuestos." or "No hay polígonos con error de geometría." ("There are no ready
polygons.", "There are no overlapping polygons.", "There are no polygons with a geometry error.").

#### Scenario: Ready and overlapping farms

- **WHEN** a validation returns 8 `VALID` farms and 2 farms that overlap each other, and the user
  opens the results
- **THEN** the cards read 8, 2 and 0, the tabs read "Listos (8)", "Superpuestos (2)" and "Con error
  de geometría (0)", and "Superpuestos" is selected, listing the 2 farms

#### Scenario: A farm with both problems

- **WHEN** CO-004 overlaps CO-005 and also crosses itself
- **THEN** CO-004 is listed in "Superpuestos" and in "Con error de geometría", and both tabs count it

#### Scenario: Only geometry errors

- **WHEN** a validation returns 5 `VALID` farms and 1 farm with holes, and the user opens the results
- **THEN** "Con error de geometría (1)" is selected

#### Scenario: Nothing to review

- **WHEN** every farm is `VALID`
- **THEN** "Listos" is selected, and "Superpuestos (0)" says "No hay polígonos superpuestos." when
  opened

#### Scenario: Choosing a tab keeps the search

- **WHEN** the user searched "Marta" and presses "Listos"
- **THEN** the URL holds `status=ready` and `search=Marta`

#### Scenario: An old link

- **WHEN** the user opens `/polygons-validation?status=inconsistent`
- **THEN** the page shows the default tab

## REMOVED Requirements

### Requirement: Two tabs split the results

**Reason**: The tabs "Polígonos válidos" and "Polígonos inconsistentes" named the farms differently
from the summary cards above them (design review V1).
**Migration**: Replaced by "Three tabs repeat the summary cards". A link with `?status=valid` or
`?status=inconsistent` opens the default tab.

## MODIFIED Requirements

### Requirement: The status says what the farm needs

The Estado column SHALL show one status per farm, chosen in this order, each with its own action:
1. **a geometry error:** the farm has an inconsistency other than `overlap` (`invalid_geometry`, `empty_polygon`, `polygon_with_holes` or `point_area_over_limit`). The status SHALL say the error in words (for example, that the polygon crosses itself, that it has holes, or that a point of 5 ha must be declared as a polygon) and offer "Ver error", which opens the error's explanation.
2. **"Validado manualmente":** the farm's status is `VALID_MANUALLY`. It SHALL offer "Deshacer", which sets the farm back to `NOT_VALID` from the row, moves it back to "Superpuestos" and says "<ID> volvió a Superpuestos".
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
- **THEN** its status reads "El polígono tiene huecos" ("The polygon has holes" in English), with "Ver error", it is listed in "Con error de geometría", and it is counted in the geometry error card

#### Scenario: Undoing from the row

- **WHEN** CO-007 is validated manually and the user presses its "Deshacer"
- **THEN** CO-007 is `NOT_VALID` again, it is listed in "Superpuestos", and the page says
  "CO-007 volvió a Superpuestos"

#### Scenario: A point over 4 ha

- **WHEN** CO-008 is a point of 5 ha with a `point_area_over_limit` inconsistency
- **THEN** it is listed in "Con error de geometría", its status reads "Punto de 5 ha: más de 4 ha se declara como polígono", with "Ver error", and the explanation it opens says that a plot of more than 4 ha must be declared as a polygon (art. 2(28)) and offers no manual validation

#### Scenario: A ready farm

- **WHEN** a farm is `VALID`
- **THEN** its status is "Listo" and it offers no action

### Requirement: Reviewing a farm's overlaps

"Validar manualmente" on an overlapping farm SHALL open one modal for that farm, listing **every** overlap it has. The modal SHALL show:
- a map with the farm, each neighbour and each overlapping area;
- one line per neighbour, with the neighbour's ID, the overlap's area and percentage, and its criticality;
- one control that validates the farm manually.

Checking the control SHALL set the farm's status to `VALID_MANUALLY`: its row SHALL then read "Validado manualmente" and the farm SHALL move to "Listos", with a notice "<ID> pasó a Listos" ("<ID> moved to Ready"). Unchecking it SHALL set the farm back to `NOT_VALID`, move it back to "Superpuestos", with a notice "<ID> volvió a Superpuestos" ("<ID> moved back to Overlapping"). The modal SHALL stay open while the farm changes tab. The control SHALL change only that farm: a neighbour is validated from its own row. The status SHALL change in the browser's flow state only, as today.

#### Scenario: Validating a farm with two neighbours

- **WHEN** the user opens "Validar manualmente" on CO-007, which overlaps CO-002 and CO-009, and checks the control
- **THEN** the modal lists both overlaps, CO-007 reads "Validado manualmente" and moves to "Listos" with the notice "CO-007 pasó a Listos", and CO-002 and CO-009 keep their own status

#### Scenario: Undoing a manual validation

- **WHEN** the modal of a farm validated manually is open and the user unchecks the control
- **THEN** the farm reads "Se superpone con …" again, back in "Superpuestos"

### Requirement: The results table lists the selected tab's farms

The results table SHALL list the selected tab's farms, one row per farm, in upload order, in the
shared results table (see `results-data-table`), at the screen's full width. The columns SHALL be:
- ID;
- Productor;
- Cultivo;
- Producción, with its unit;
- Área, from the parsed farm: in m² up to 5000 m², in hectares above, so a small polygon never reads
  "0 ha";
- Tipo (polygon or point);
- Origen: "Dibujo" for a drawn farm, else the file name, shown on at most two lines with an
  ellipsis and in full on hover;
- Estado.

A farm whose area could not be computed (null, or the negative sentinel) SHALL show "—" as its area,
never a number such as "-0 ha". The page's search SHALL narrow the table by ID, producer and crop.
Every column SHALL sort. ID, Productor, Cultivo, Tipo, Origen and Estado SHALL filter by value;
Estado SHALL filter by the status's kind — "Listo", "Validado manualmente", "Superposición" or
"Error de geometría" — not by its text; Producción and Área SHALL sort only. Column filters and the
sort SHALL last when the user switches tabs. The downloads SHALL keep exporting every farm.

#### Scenario: A polygon without area

- **WHEN** a farm's polygon is empty, so its area is null, or crosses itself, so its area comes as -1
- **THEN** its Área cell shows "—"

#### Scenario: A very small polygon

- **WHEN** a farm's polygon measures 36 m²
- **THEN** its Área cell shows "36 m²"

#### Scenario: Searching

- **WHEN** the user types a producer's name in the search
- **THEN** only that producer's farms of the selected tab stay in the table

#### Scenario: Filtering by status kind

- **WHEN** the "Superpuestos" tab holds 3 farms, one of which also crosses itself, and the user
  keeps only "Error de geometría" in Estado's menu
- **THEN** the table shows that one farm

#### Scenario: A long file name

- **WHEN** a farm came from "cooperativa_norte_fincas_actualizadas_noviembre_2026_version_final.xlsx"
- **THEN** its Origen cell shows at most two lines ending in "…", and hovering it shows the whole
  name

#### Scenario: Filters across tabs

- **WHEN** the user hides a producer in the "Superpuestos" tab and switches to "Listos" and back
- **THEN** that producer is still hidden in "Superpuestos"

### Requirement: The results count follows the search and the filters

The stage 1 results section's subtitle SHALL say how many elements the results hold and, as today,
how many are polygons and how many points. While the page's search or a column filter narrows the
selected tab, the subtitle SHALL instead say "<shown> de <total> elementos", where `<shown>` is the
number of rows the table lists and `<total>` the selected tab's count (the number its tab shows).

#### Scenario: No search

- **WHEN** the results hold 7 farms, 2 polygons and 5 points, and nothing narrows the table
- **THEN** the subtitle reads "7 elementos · 2 polígonos y 5 puntos"

#### Scenario: A search leaves one row

- **WHEN** the "Superpuestos" tab holds 5 farms and the user searches "Marta", which matches one of
  them
- **THEN** the subtitle reads "1 de 5 elementos"

#### Scenario: A column filter

- **WHEN** the "Superpuestos" tab holds 5 farms and Estado's menu keeps only "Error de geometría",
  which 2 of them have
- **THEN** the subtitle reads "2 de 5 elementos"

### Requirement: One notice sums up the validation

When a stage 1 validation finishes, the page SHALL open one notice that counts each farm once: the
farms ready (`VALID` or `VALID_MANUALLY`, the "Listos" tab) and, when there are any, the farms to
review (`NOT_VALID`, whether they overlap, have a geometry error or both). With nothing to review
it SHALL be a success notice, "Validación lista: <N> listos"; otherwise an information notice,
"Validación lista: <N> listos, <M> por revisar", so it closes on its own like any information
notice: the farms to review stay in the "Superpuestos" and "Con error de geometría" tabs. A farm
SHALL count once whatever number of inconsistencies it has. The notice about earlier manual
validations that need a new review SHALL stay a separate warning.

#### Scenario: A farm that overlaps two others

- **WHEN** a validation returns farm A overlapping B and C, and farm N valid
- **THEN** one information notice reads "Validación lista: 1 listo, 3 por revisar", not 4
  inconsistent polygons

#### Scenario: A farm with an overlap and a geometry error

- **WHEN** a validation returns farm A overlapping B, A also crossing itself, and farm N valid
- **THEN** one information notice reads "Validación lista: 1 listo, 2 por revisar"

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
- **THEN** CO-001 reads "Listo" in "Listos"

#### Scenario: Removing a farm with a geometry error

- **WHEN** the user removes CO-005 from its geometry error modal and confirms
- **THEN** CO-005 leaves the results, and the "Con error de geometría" tab's count goes down by one

#### Scenario: An analysis already ran

- **WHEN** a territorial analysis exists and the user removes a farm in stage 1
- **THEN** the analysis is marked outdated, and the layers page re-runs it with the remaining farms

#### Scenario: Cancelling

- **WHEN** the user presses "Quitar" and then "Cancelar"
- **THEN** the farm stays, with its status
