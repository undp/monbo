# validation-results Specification

## Purpose
TBD - created by archiving change stage-one-unified-table. Update Purpose after archive.
## Requirements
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

### Requirement: A geometry error can't be validated manually

"Ver error" on a farm with a geometry error SHALL open an informational modal with the polygon on a map. The modal SHALL NOT offer manual validation, since such a polygon is never analysed. When a farm has both a geometry error and an overlap, the geometry error SHALL decide its status. A manual validation from an earlier validation SHALL NOT come back to a farm that now has a geometry error.

The modal SHALL explain the error in the UI's language. When the API's reason ends with the error's location (`[x y]`, longitude then latitude, within ±180 and ±90), the explanation SHALL give that place as a latitude and a longitude ("Los bordes se cruzan en lat. -0,25; long. -76,35."), and the map SHALL mark it. An error without a reason, such as `polygon_with_holes`, SHALL be explained in words and SHALL NOT mark a place. The API's raw reason SHALL NOT be printed in the explanation; it MAY be offered inside a closed "Mensaje del sistema" disclosure. When the farms came from the flow's upload list, the modal SHALL offer "Corregir y volver a subir", which opens the stage 1 upload list. A `point_area_over_limit` has no reason and no location: its explanation SHALL give the point's area and the 4 ha limit, and say that a larger plot must be declared as a polygon (Regulation (EU) 2023/1115, art. 2(28)), and the map SHALL mark no place.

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

#### Scenario: Reviewing a point over 4 ha

- **WHEN** the user opens "Ver error" on a point with a `point_area_over_limit` inconsistency of 5 ha
- **THEN** the modal reads "Este punto declara 5 ha. Una parcela de más de 4 ha debe declararse como
  polígono (Reglamento (UE) 2023/1115, art. 2(28)).", shows no "Mensaje del sistema" and has no
  control to validate the farm

#### Scenario: Going back to fix the file

- **WHEN** the farms came from the upload list and the user presses "Corregir y volver a subir"
- **THEN** the browser opens `/polygons-validation/upload-data` with the list kept

#### Scenario: A validated farm that now has holes

- **WHEN** a farm validated manually over an overlap is validated again and now also has a `polygon_with_holes` inconsistency
- **THEN** its status is the geometry error, not "Validado manualmente"

### Requirement: Adding more polygons after a validation

The results page SHALL offer "Agregar más polígonos" when the farms were parsed from the flow's
upload list, whichever stage they were uploaded on, also when the list was emptied since. It SHALL go to `/polygons-validation/upload-data` with the upload
list as the user last left it, including the rows they deleted. The page SHALL NOT validate again
until the user presses its button. Pressing it SHALL parse and validate every farm in the list
together, old and new, because a new polygon can overlap an old one. The new validation SHALL drop
the stage 2 results, as uploading new farms does.

#### Scenario: Adding a drawn farm

- **WHEN** the user validated an Excel of 10 farms, presses "Agregar más polígonos", draws one farm
  and presses the button
- **THEN** the list shows the Excel's 10 farms and the drawn one before the button is pressed, and
  the results show 11 farms afterwards

#### Scenario: Farms uploaded on stage 2

- **WHEN** the user uploaded an Excel on stage 2, then validated it on stage 1, and presses
  "Agregar más polígonos" on the results
- **THEN** the upload page lists the Excel's farms

#### Scenario: Going back without changes

- **WHEN** the user presses "Agregar más polígonos" and leaves the upload page without pressing its
  button
- **THEN** the earlier results stay as they were

### Requirement: Manual validations survive a new validation only for the same overlaps

After a new validation from "Agregar más polígonos", a farm that was `VALID_MANUALLY` SHALL stay `VALID_MANUALLY` only when all of these hold:
- it is the same polygon: the same geometry, whatever ID the API gives it now, and no other farm of the list has that geometry;
- it has no geometry error;
- it overlaps exactly the same polygons as when it was validated.

Otherwise it SHALL take the status the API returned, so nobody is validated without having seen each of their overlaps, and a validation SHALL never pass to another farm through its ID. When a validated polygon still in the list loses its validation, or a farm with its ID is listed with another geometry, the page SHALL say how many validations were dropped and why, counting each once. A farm the user deleted SHALL NOT count. A validation that fails SHALL NOT leave the earlier results on the new farms, and a retry from the same page, while it stays open, SHALL still put the manual validations back.

#### Scenario: A new farm away from the validated ones

- **WHEN** CO-003 was validated manually over CO-006, and the user adds a farm that overlaps neither
- **THEN** CO-003 still reads "Validado manualmente"

#### Scenario: A new farm on top of a validated one

- **WHEN** CO-003 was validated manually over CO-006, and the user adds CO-020, which overlaps CO-003
- **THEN** CO-003 reads "Se superpone con 2 polígonos", and a notice says 1 manual validation was dropped because of new overlaps

#### Scenario: The neighbour was deleted

- **WHEN** CO-003 was validated manually over CO-006, and the user deletes CO-006 from the list and validates again
- **THEN** CO-003 takes the API's status, `VALID`, and reads "Listo"

#### Scenario: An edited drawing

- **WHEN** a drawn farm was validated manually, and the user edits its drawing and validates again
- **THEN** the farm takes the API's status, and the notice says 1 manual validation was dropped

#### Scenario: Positional IDs shift after a deleted row

- **WHEN** an Excel without IDs lists five farms in a row, each overlapping the next, the third one (ID 3) was validated manually, and the user deletes the first row and validates again
- **THEN** the validated polygon, now ID 2, still reads "Validado manualmente", and the polygon that now has ID 3 reads "Se superpone con 2 polígonos"

### Requirement: The results texts are translated

Every text of the results table, its tabs, its statuses and their actions, its notices, the overlap modal and the geometry error modal SHALL exist in Spanish and English.

#### Scenario: English results

- **WHEN** the user views the results in English
- **THEN** the tabs, columns, statuses, "Validate manually", "See error", "Undo" and "Add more polygons" are in English

### Requirement: The results table lists the selected tab's farms

The results table SHALL list the selected tab's farms, one row per farm, in upload order, in the
shared results table (see `results-data-table`), at the screen's full width. The columns SHALL be:
- ID;
- Productor;
- Cultivo, only when at least one farm of the validation has a crop type;
- Producción, with its unit, only when at least one farm of the validation has a production;
- Área, from the parsed farm: in m² up to 5000 m², in hectares above, so a small polygon never reads
  "0 ha";
- Tipo (polygon or point);
- Estado.

Productor, and Cultivo when shown, SHALL take the width the row has left; ID, Producción, Área, Tipo and Estado SHALL be as wide as their content, so the table never leaves an empty band after Estado. From the `sm` breakpoint up, a status and its action SHALL stay on one line; below it they MAY wrap.

A farm whose area could not be computed (null, or the negative sentinel) SHALL show "—" as its area,
never a number such as "-0 ha". A farm without a crop type or a production, in a table that shows
that column, SHALL show "—" in it, never "0" or "null"; it SHALL sort after the farms that have one. The table SHALL NOT show which file a farm came from: the upload
list does, with one block per file. The page's search SHALL narrow the table by ID, producer and crop.
Every column SHALL sort. ID, Productor, Cultivo, Tipo and Estado SHALL filter by value;
Estado SHALL filter by the status's kind — "Listo", "Validado manualmente", "Superposición" or
"Error de geometría" — not by its text; Producción and Área SHALL sort only. Column filters and the
sort SHALL last when the user switches tabs. The downloads SHALL keep exporting every farm.

#### Scenario: A polygon without area

- **WHEN** a farm's polygon is empty, so its area is null, or crosses itself, so its area comes as -1
- **THEN** its Área cell shows "—"

#### Scenario: No farm with production data

- **WHEN** no validated farm has a crop type nor a production
- **THEN** the table has no Cultivo and no Producción column

#### Scenario: Some farms without production data

- **WHEN** farm F01 has the crop "Café" and 12 kg, and farm F02 has neither
- **THEN** the table shows both columns, and F02's cells read "—"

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

- **WHEN** the validated farms came from
  "cooperativa_norte_fincas_actualizadas_noviembre_2026_version_final.xlsx", `lote.kml` and a drawing
- **THEN** the columns are ID, Productor, Cultivo, Producción, Área, Tipo and Estado, and neither a
  file name nor "Dibujo" shows in the table

#### Scenario: Filters across tabs

- **WHEN** the user hides a producer in the "Superpuestos" tab and switches to "Listos" and back
- **THEN** that producer is still hidden in "Superpuestos"

#### Scenario: Columns without production data

- **WHEN** no validated farm has a crop type nor a production, on a wide screen
- **THEN** Productor takes the free width, and Área, Tipo and Estado sit together at the table's right edge with no empty space after Estado

### Requirement: The summary cards inform

The three summary cards above the results (ready to analyze, overlapping, with a geometry error)
SHALL show their counts and SHALL NOT be buttons: they don't filter the table and have no pressed
state. A card's number SHALL follow the same rule as before: ready means valid or validated
manually, overlapping means not valid with an overlap, and with an error means not valid with a
geometry inconsistency; a farm with both an overlap and a geometry error counts in both.

#### Scenario: The cards' numbers

- **WHEN** the results have 10 farms ready, 2 overlapping and 1 with a geometry error
- **THEN** the cards read 10, 2 and 1, and pressing one changes nothing

### Requirement: The validation results page's footer counts the farms

The validation results page SHALL end with the flow's step footer. It SHALL count each farm once:
"listos" (valid or validated manually), "por revisar" (an overlap to review) and "con error" (a
geometry error). Its back link "Editar carga" SHALL open the stage 1 upload, and its button SHALL
read "Analizar N polígonos", N being the ready farms, or "Ir al análisis" when no farm is ready. The
button SHALL open the stage 2 layers page, with no dialog, and SHALL never be off.

#### Scenario: The footer's counts

- **WHEN** 10 farms were validated: 6 valid, 1 validated manually, 2 with only an overlap and 1
  with a geometry error and an overlap
- **THEN** the footer reads "7 listos", "2 por revisar" and "1 con error", and the button
  "Analizar 7 polígonos"

#### Scenario: No farm ready

- **WHEN** every farm has an overlap
- **THEN** the button reads "Ir al análisis" and opens `/territorial-analysis/layers`

#### Scenario: Back to the upload

- **WHEN** the user presses "Editar carga"
- **THEN** the browser goes to `/polygons-validation/upload-data`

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

### Requirement: The review modals show their headers whole

The overlap modal's and the geometry error modal's table headers SHALL wrap onto more lines instead
of being cut, so "Superficie superpuesta" reads whole.

#### Scenario: The overlap modal's headers

- **WHEN** the user opens the overlaps of a farm
- **THEN** every column header, "Superficie superpuesta" included, reads whole

### Requirement: An estimated area says so

In the stage 1 results table, a point farm whose summary has `areaEstimated: true` SHALL show its area
followed by "(estimado)", for example "4 ha (estimado)". The mark SHALL have a tooltip, reachable with
the keyboard, saying that the file gave no area for the point and the area shown is the default one.
Any other farm's area SHALL read as before. Sorting by area SHALL use the same number.

#### Scenario: A point without area

- **WHEN** F05 was uploaded as a point without area and the API answered `areaEstimated: true` with
  40,000 m²
- **THEN** its Área cell reads "4 ha (estimado)", and hovering or focusing it says "El archivo no trae
  la superficie de este punto: se usa 4 ha por defecto."

#### Scenario: A point with its area

- **WHEN** a point was uploaded with 1 ha and the API answered `areaEstimated: false`
- **THEN** its Área cell reads "1 ha", without "(estimado)"

### Requirement: A farm's row shows its country alert

The web SHALL send each farm's declared `country` to `POST /polygons_validation/validate`. When the response has a country alert for a farm, the farm's row in the validation results SHALL show it under the farm's status, in the warning colour: "Fuera del país declarado (detectado: PE)" (with the detected code), "Fuera del país declarado (ningún país)" when no country was detected, or "Cruza la frontera (CO, EC)" (the declared country, then the others), and their English versions "Outside the declared country (detected: PE)", "Outside the declared country (no country)" and "Crosses the border (CO, EC)". Hovering the alert SHALL show "Límite aproximado (Natural Earth 1:50m)" ("Approximate border (Natural Earth 1:50m)"). The alert SHALL NOT change the farm's status, tab, summary cards, filters, actions or whether it is analysed. Removing a farm from the results SHALL drop its alert.

#### Scenario: A farm in Peru declared in Colombia

- **WHEN** the validation returns an `outside_declared_country` alert with `detectedCountry` `PE` for farm F09, which is `VALID`
- **THEN** F09's row shows "Listo" and, under it, "Fuera del país declarado (detectado: PE)", and F09 stays in the "valid" tab

#### Scenario: A farm across a border

- **WHEN** the validation returns a `crosses_border` alert for F08 with `declaredCountry` `CO` and `otherCountries` `["EC"]`
- **THEN** F08's row shows "Cruza la frontera (CO, EC)"

#### Scenario: No country detected

- **WHEN** the alert's `detectedCountry` is `null`
- **THEN** the row shows "Fuera del país declarado (ningún país)"

#### Scenario: An alert next to an overlap

- **WHEN** a farm has an overlap and a country alert
- **THEN** its row shows the overlap status with its "Validar manualmente" action and, under it, the country alert

#### Scenario: The country is sent

- **WHEN** farms declared in `CO` are validated
- **THEN** each item of the request carries `country` `CO`

#### Scenario: A removed farm

- **WHEN** a farm with a country alert is removed from the results
- **THEN** the results no longer hold its alert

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

### Requirement: The result tabs scroll when they don't fit

The validation result tabs SHALL scroll sideways when they don't fit their width, with scroll
buttons on touch screens too, and the selected tab SHALL be scrolled into view. The page SHALL NOT
scroll sideways because of them.

#### Scenario: Phone

- **WHEN** the validation results are opened at 375 px
- **THEN** the tabs "Listos", "Superpuestos" and "Con error de geometría" can be reached by
  scrolling the tab row, and the page has no horizontal scroll

#### Scenario: The selected tab is visible

- **WHEN** the validation results are opened at 375 px with `?status=error`
- **THEN** the "Con error de geometría" tab is scrolled into view and selected

### Requirement: On a phone each validated farm is a card

Below 600 px wide each farm of the validation results SHALL be a card showing its ID, its producer,
its status with the same action the table's status cell offers, and one line with its type, crop,
production and area, leaving out the crop and the production when the farm has none. The ID SHALL be a button that opens the farm's detail, as a row click does on
the table. The tabs SHALL keep choosing which farms are listed.

#### Scenario: A ready farm

- **WHEN** the validation results with farm "E1-001" (Ana Lucía Mora, Café, polygon) are opened at
  375 px
- **THEN** a card shows "E1-001", "Ana Lucía Mora", its status "Listo" and a line with "Polígono",
  "Café", its production and its area

#### Scenario: A farm without production data

- **WHEN** a validated farm without crop type and production is listed at 375 px
- **THEN** its card's line shows its type and its area, with no "—", "null" or "0" in their place

#### Scenario: Opening the detail

- **WHEN** the user taps "E1-001" on its card
- **THEN** the farm's detail opens, as when its row is clicked on the table

#### Scenario: An overlapping farm

- **WHEN** a farm with an overlap is listed on the "Superpuestos" tab at 375 px
- **THEN** its card shows the status action that opens the overlap review

### Requirement: A validation refused for too many overlaps says why

When `POST /polygons_validation/validate` refuses the farms with `too_many_overlaps`
(see `polygon-validation`, "The overlap check has an upper limit"), the polygons
validation page and the territorial analysis page SHALL show, instead of the generic
error, a message in the page's language that says there are too many farms stacked on
the same place and suggests checking for repeated farms or a file uploaded several
times. Any other validation error SHALL keep the generic message.

#### Scenario: Too many overlaps, in Spanish

- **WHEN** the validation is refused with `too_many_overlaps` on a page in Spanish
- **THEN** the notice reads «Hay demasiadas parcelas encimadas en un mismo lugar.
  Revisa si hay parcelas repetidas o si subiste el mismo archivo varias veces.»

#### Scenario: Another validation error

- **WHEN** the validation fails for any other reason
- **THEN** the notice shows the generic error, as today

