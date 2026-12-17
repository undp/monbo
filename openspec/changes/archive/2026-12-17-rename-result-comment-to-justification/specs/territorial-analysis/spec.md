## ADDED Requirements

### Requirement: A polygon's result can carry a justification

The user SHALL be able to add one justification per polygon to explain or give context to its results,
from the results table's Justificación column. A polygon without a justification SHALL show a "+ Agregar"
button there. A polygon with a justification SHALL show a message icon instead of the text; hovering the
icon or focusing it with the keyboard SHALL show the whole justification in a tooltip, keeping its line
breaks. The icon SHALL be a button named "Editar justificación del polígono <ID>", and the "+ Agregar"
button SHALL be named "Agregar justificación al polígono <ID>", so each row's button is told apart by
its polygon.

Pressing "+ Agregar" or the icon SHALL open a modal titled "Justificación · Polígono <ID>" ("Justification · Polygon <ID>" in English, with no "n°" or "no." before the ID) with the
producer, the note that the justification goes in the polygon's sheet of the report, the polygon's class
in each analysed category (as the report's sheet reads it), and a multi-line field labelled
"Justificación" with the polygon's current justification. The field SHALL accept at most 500 characters and
show how many are used ("87 / 500"). "Guardar" SHALL store the text without leading or trailing
whitespace; storing an empty or whitespace-only text SHALL delete the justification. "Eliminar
justificación" SHALL show only when the polygon already has a justification, and SHALL delete it without a
second confirmation. "Cancelar", the close button and Escape SHALL close the modal without changing
the justification.

Justifications SHALL live only in the browser's flow state, by farm ID, with the rest of the flow: they
SHALL survive a change of the interface language, SHALL be lost on a page reload, SHALL NOT be sent
to the API and SHALL NOT be part of any usage event. Starting a new flow and changing the analysis
country SHALL drop every justification. A justification SHALL NOT change any result, class, counter or layer
filter.

#### Scenario: Adding a justification

- **WHEN** the user presses "+ Agregar" on CO-0002, types "Renovación del cafetal en 2022." and
  presses "Guardar"
- **THEN** the modal closes, and CO-0002's Justificación cell shows the message icon instead of
  "+ Agregar"

#### Scenario: Reading a justification

- **WHEN** CO-0002 has the justification "Renovación del cafetal en 2022." and the user hovers its icon,
  or focuses it with Tab
- **THEN** a tooltip shows "Renovación del cafetal en 2022."

#### Scenario: Editing a justification

- **WHEN** the user presses CO-0002's icon
- **THEN** the modal opens with "Renovación del cafetal en 2022." in the field, "31 / 500" under
  it, and "Eliminar justificación"

#### Scenario: Deleting a justification

- **WHEN** the user presses "Eliminar justificación" in CO-0002's modal
- **THEN** the modal closes and CO-0002 shows "+ Agregar" again

#### Scenario: Saving only spaces

- **WHEN** CO-0002 has a justification and the user replaces it with "   " and presses "Guardar"
- **THEN** CO-0002 has no justification

#### Scenario: Surrounding whitespace

- **WHEN** the user saves "  Acta adjunta.  "
- **THEN** the stored justification is "Acta adjunta."

#### Scenario: Over the limit

- **WHEN** the user types or pastes a text of 600 characters
- **THEN** the field keeps the first 500 and reads "500 / 500"

#### Scenario: Cancelling

- **WHEN** the user edits CO-0002's justification and presses "Cancelar" or Escape
- **THEN** CO-0002 keeps its earlier justification

#### Scenario: Changing the language

- **WHEN** CO-0002 has a justification and the user switches the interface to English
- **THEN** CO-0002 still has its justification, as written

#### Scenario: New flow

- **WHEN** the user starts a new flow, or confirms a change of country
- **THEN** no polygon has a justification

#### Scenario: The modal's title

- **WHEN** the user opens the justification modal of polygon QA-G-101, in Spanish and then in English
- **THEN** it is titled "Justificación · Polígono QA-G-101", and then "Justification · Polygon QA-G-101"

### Requirement: A new analysis discards the justifications

When at least one polygon has a justification, pressing "Analizar" on the stage 2 layers page SHALL NOT
start the analysis. It SHALL open a warning titled "Se descartarán las justificaciones" that says how
many polygons have a justification ("Hay 3 polígonos con justificación. Un análisis nuevo cambia los
resultados que explican, así que se borrarán."; "Hay 1 polígono con justificación. Un análisis nuevo
cambia los resultados que explica, así que se borrará." for one),
with "Cancelar" and "Analizar y descartar". "Cancelar", the close button and Escape SHALL close it
and change nothing. "Analizar y descartar" SHALL start the analysis of the page's choices; every
justification SHALL be dropped when that analysis succeeds, and none when it fails. Without justifications,
"Analizar" SHALL start the analysis at once, as before.

A recalculation of an outdated analysis (after a layer changed) SHALL keep every justification. Loading
new farms, on stage 1's or stage 2's upload, SHALL drop every justification together with the results.

#### Scenario: Analizar with justifications

- **WHEN** 3 polygons have a justification and the user presses "Analizar"
- **THEN** the warning says "Hay 3 polígonos con justificación…", and no analysis request is sent

#### Scenario: Cancelling the warning

- **WHEN** the user presses "Cancelar" in the warning
- **THEN** no analysis starts and the 3 justifications stay

#### Scenario: Confirming

- **WHEN** the user presses "Analizar y descartar" and the analysis succeeds
- **THEN** the results page shows the new results and no polygon has a justification

#### Scenario: A failed analysis

- **WHEN** the user confirms and the analysis request fails
- **THEN** the earlier results and their 3 justifications stay

#### Scenario: Analizar without justifications

- **WHEN** no polygon has a justification and the user presses "Analizar"
- **THEN** the analysis starts with no warning

#### Scenario: Recalculation after a layer change

- **WHEN** CO-0002 has a justification, a layer of the analysis changes, and the layers page recalculates
  the analysis on opening
- **THEN** CO-0002 still has its justification after the new results arrive

#### Scenario: New farms

- **WHEN** CO-0002 has a justification and the user uploads farms again on stage 1 or on stage 2
- **THEN** no polygon has a justification

## MODIFIED Requirements

### Requirement: Results table grouped by category

The stage 2 results table SHALL be in a "Resultado por polígono y capa" section, subtitled
"Porcentaje del polígono que coincide con cada capa", with the search and the map toggle in the
section's header. It SHALL be the shared results table (see `results-data-table`) in the flow's
table style: the ID in blue, uppercase headers, and the farm columns ID, Productor and Justificación,
in that order (see "A polygon's result can carry a justification"). It SHALL show
a header row that groups the layer columns by category, with the category's icon, color and name
over its layers, and layer columns ordered by category. Each cell SHALL be a pill with the result
of its layer for the farm: a check and the category's `ok` label when `ok`; when `flagged`, in the
flagged color, a percentage followed by the category's `flagged` label for a polygon: the finding as
a share of its area for `avoid` ("<finding> del área · <flagged label>" / "<finding> of the area ·
<flagged label>") and the share inside the layer for `required` ("<share> dentro · <flagged label>" /
"<share> inside · <flagged label>"); and only the category's `flagged` label for a point, whose percentage
means nothing; "Sin dato" when `unknown`.
The finding SHALL be `value` for `avoid` and `1 − value` for `required`. A flagged finding SHALL
never read as "0%" nor as the threshold itself: with a threshold of 0, a finding under 0.1% reads
"< 0,1%"; with a threshold of 5, a finding of 5.04% reads "> 5%". A flagged share inside SHALL
never read as "100%" nor as the least the category asks for (100% minus the threshold): with a
threshold of 0, a share of 99.96% reads "> 99,9%"; with a threshold of 5, one of 94.96% reads
"< 95%".

The ID, Productor and layer columns SHALL sort: ID (as numbers when every ID is a number),
Productor (ignoring accents), and each layer by its finding. The Justificación column SHALL NOT sort.
ID and Productor SHALL filter by value. Justificación SHALL filter by "Con justificación" / "Sin
justificación". Each layer column SHALL
filter by result class, listing the category's `ok` label, its `flagged` label and "Sin dato" with
how many farms have each; a layer without a category lists only "Sin dato". The table SHALL keep
its search and its footer row with each layer's `ok` counter; the footer SHALL be hidden while the
search or any column filter narrows the rows, since the counters count every farm.

#### Scenario: A farm outside the agricultural frontier

- **WHEN** Frontera agrícola is `required` with a threshold of 5 and its labels are "Dentro de la
  frontera agrícola" / "Fuera de la frontera agrícola", and a farm's value for its layer is `0.82`
- **THEN** the cell reads "82% dentro · Fuera de la frontera agrícola" in the flagged color

#### Scenario: A point outside the agricultural frontier

- **WHEN** the same category applies and QA-005, a point, has the value `0.0004` for its layer
- **THEN** the cell reads "Fuera de la frontera agrícola" in the flagged color, with no percentage

#### Scenario: English

- **WHEN** the table is in English and a polygon's finding under the same rule is 18%
- **THEN** the cell reads "82% inside · Outside the agricultural frontier"

#### Scenario: Under the threshold

- **WHEN** Deforestación has a threshold of 2 and a farm's GFW value is `0.005`
- **THEN** the cell reads "Libre de deforestación", without a percentage

#### Scenario: A tiny finding with a threshold of 0

- **WHEN** Áreas protegidas is `avoid` with a threshold of 0 and a farm's value for its layer is
  `0.0004`
- **THEN** the cell reads "< 0,1% del área · Dentro de un área protegida", not "0% del área · …"

#### Scenario: A finding just above the threshold

- **WHEN** Frontera agrícola is `required` with a threshold of 5 and a farm's value is `0.9496`
- **THEN** the cell reads "> 5% del área · Fuera de la frontera agrícola", not "5% del área · …"

#### Scenario: Grouped header

- **WHEN** the analysis used GFW and TMF (Deforestación) and UPRA (Frontera agrícola)
- **THEN** the header shows "Deforestación" over the GFW and TMF columns and "Frontera agrícola"
  over the UPRA column, and the header over ID, Productor and Justificación spans those three columns

#### Scenario: Searching

- **WHEN** the user types "CO-0002" in the section's search
- **THEN** the table shows only that farm, and the footer row of counters is hidden

#### Scenario: Filtering a layer by result

- **WHEN** GFW has 3 farms "Libre de deforestación", 1 "Con deforestación" and 1 "Sin dato", and
  the user keeps only "Con deforestación" in GFW's menu
- **THEN** the table shows that farm, GFW's header shows the filled funnel, and the footer row of
  counters is hidden

#### Scenario: Filtering by comment

- **WHEN** 2 of 5 farms have a justification and the user keeps only "Sin justificación" in Justificación's menu
- **THEN** the table shows the 3 farms without a justification, the menu listed "Con justificación (2)" and
  "Sin justificación (3)", and the footer row of counters is hidden

## REMOVED Requirements

### Requirement: A polygon's result can carry a comment

**Reason**: Replaced by "A polygon's result can carry a justification", in the words the interface now uses.

**Migration**: None. No data is stored.

### Requirement: A new analysis discards the comments

**Reason**: Replaced by "A new analysis discards the justifications", in the words the interface now uses.

**Migration**: None. No data is stored.
