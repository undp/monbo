## ADDED Requirements

### Requirement: Two tabs split the results

The stage 1 results page (`/polygons-validation`) SHALL show two tabs above the results table,
"Polígonos válidos" first and "Polígonos inconsistentes" second, each with how many farms it holds.
"Polígonos válidos" SHALL hold the farms whose status is `VALID` or `VALID_MANUALLY`, and
"Polígonos inconsistentes" the farms whose status is `NOT_VALID` (an overlap, a geometry error, or
both): every farm SHALL be in exactly one tab. The counts SHALL be the tabs' totals, not narrowed by
the search or the column filters. The tabs SHALL use the v2 look: sentence case, the flow's blue for
the selected tab and its indicator.

The selected tab SHALL be kept in the URL as `?status=valid` or `?status=inconsistent`, next to the
search, and choosing a tab SHALL keep the search. Without a `status`, or with an unknown one, the
page SHALL show "Polígonos inconsistentes" when it holds at least one farm, and "Polígonos válidos"
otherwise. A tab with no farm SHALL say so in the table.

#### Scenario: Ready and overlapping farms

- **WHEN** a validation returns 8 `VALID` farms and 2 farms that overlap each other, and the user
  opens the results
- **THEN** the tabs read "Polígonos válidos (8)" and "Polígonos inconsistentes (2)", and the
  inconsistent tab is selected, listing the 2 farms

#### Scenario: Nothing to review

- **WHEN** every farm is `VALID`
- **THEN** "Polígonos válidos" is selected, and "Polígonos inconsistentes (0)" says there are no
  inconsistent polygons when opened

#### Scenario: Choosing a tab keeps the search

- **WHEN** the user searched "Marta" and presses "Polígonos válidos"
- **THEN** the URL holds `status=valid` and `search=Marta`

#### Scenario: An old link

- **WHEN** the user opens `/polygons-validation?status=overlap`
- **THEN** the page shows the default tab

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

- **WHEN** the inconsistent tab holds 3 overlapping farms and 2 with a geometry error, and the user
  keeps only "Error de geometría" in Estado's menu
- **THEN** the table shows the 2 farms with a geometry error

#### Scenario: A long file name

- **WHEN** a farm came from "cooperativa_norte_fincas_actualizadas_noviembre_2026_version_final.xlsx"
- **THEN** its Origen cell shows at most two lines ending in "…", and hovering it shows the whole
  name

#### Scenario: Filters across tabs

- **WHEN** the user hides a producer in the inconsistent tab and switches to the valid tab and back
- **THEN** that producer is still hidden in the inconsistent tab

### Requirement: The summary cards inform

The three summary cards above the results (ready to analyze, overlapping, with a geometry error)
SHALL show their counts and SHALL NOT be buttons: they don't filter the table and have no pressed
state. A card's number SHALL follow the same rule as before: ready means valid or validated
manually, overlapping means not valid with an overlap, and with an error means not valid with a
geometry inconsistency; a farm with both an overlap and a geometry error counts in both.

#### Scenario: The cards' numbers

- **WHEN** the results have 10 farms ready, 2 overlapping and 1 with a geometry error
- **THEN** the cards read 10, 2 and 1, and pressing one changes nothing

## MODIFIED Requirements

### Requirement: Reviewing a farm's overlaps

"Revisar" on an overlapping farm, or on a farm validated manually, SHALL open one modal for that farm, listing **every** overlap it has. The modal SHALL show:
- a map with the farm, each neighbour and each overlapping area;
- one line per neighbour, with the neighbour's ID, the overlap's area and percentage, and its criticality;
- one control that validates the farm manually.

Checking the control SHALL set the farm's status to `VALID_MANUALLY`: its row SHALL then read "Validado manualmente" and the farm SHALL move to "Polígonos válidos", with a notice "<ID> pasó a Polígonos válidos". Unchecking it SHALL set the farm back to `NOT_VALID`, move it back to "Polígonos inconsistentes", with a notice "<ID> volvió a Polígonos inconsistentes". The modal SHALL stay open while the farm changes tab. The control SHALL change only that farm: a neighbour is validated from its own row. The status SHALL change in the browser's flow state only, as today.

#### Scenario: Validating a farm with two neighbours

- **WHEN** the user opens "Revisar" on CO-007, which overlaps CO-002 and CO-009, and checks the control
- **THEN** the modal lists both overlaps, CO-007 reads "Validado manualmente" and moves to "Polígonos válidos" with the notice "CO-007 pasó a Polígonos válidos", and CO-002 and CO-009 keep their own status

#### Scenario: Undoing a manual validation

- **WHEN** the user opens "Revisar" on a farm validated manually and unchecks the control
- **THEN** the farm reads "Se superpone con …" again, back in "Polígonos inconsistentes"

### Requirement: The results texts are translated

Every text of the results table, its tabs, its statuses, its notices and the overlap modal SHALL exist in Spanish and English.

#### Scenario: English results

- **WHEN** the user views the results in English
- **THEN** the tabs, columns, statuses, "Revisar" and "Agregar más polígonos" are in English

## REMOVED Requirements

### Requirement: One table of every farm with its status

**Reason**: The design review of 2026-11-27 brought back two tabs above the table; the farms of
one tab are listed at a time.

**Migration**: Replaced by "Two tabs split the results" and "The results table lists the selected
tab's farms", which keep the columns, the area rules and the search.

### Requirement: The summary cards filter the table

**Reason**: Users didn't discover the cards as filters; the tabs and the column filters take that
role.

**Migration**: Replaced by "The summary cards inform". The `?status=ready|overlap|error` values
are no longer read; `?status=valid|inconsistent` selects a tab.
