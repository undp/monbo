## MODIFIED Requirements

### Requirement: Results table grouped by category

The stage 2 results table SHALL be in a "Resultado por polígono y capa" section, subtitled
"Porcentaje del polígono que coincide con cada capa", with the search and the map toggle in the
section's header. It SHALL be the shared results table (see `results-data-table`) in the flow's
table style: the ID in blue, uppercase headers, and the farm columns ID, Productor and Comentario,
in that order (see "A polygon's result can carry a comment"). It SHALL show
a header row that groups the layer columns by category, with the category's icon, color and name
over its layers, and layer columns ordered by category. Each cell SHALL be a pill with the result
of its layer for the farm: a check and the category's `ok` label when `ok`; the finding percentage
and the category's `flagged` label when `flagged`, in the flagged color; "Sin dato" when `unknown`.
The finding SHALL be `value` for `avoid` and `1 − value` for `required`. A flagged finding SHALL
never read as "0%" nor as the threshold itself: with a threshold of 0, a finding under 0.1% reads
"< 0,1%"; with a threshold of 5, a finding of 5.04% reads "> 5%".

The ID, Productor and layer columns SHALL sort: ID (as numbers when every ID is a number),
Productor (ignoring accents), and each layer by its finding. The Comentario column SHALL NOT sort.
ID and Productor SHALL filter by value. Comentario SHALL filter by "Con comentario" / "Sin
comentario". Each layer column SHALL
filter by result class, listing the category's `ok` label, its `flagged` label and "Sin dato" with
how many farms have each; a layer without a category lists only "Sin dato". The table SHALL keep
its search and its footer row with each layer's `ok` counter; the footer SHALL be hidden while the
search or any column filter narrows the rows, since the counters count every farm.

#### Scenario: A farm outside the agricultural frontier

- **WHEN** Frontera agrícola is `required` with a threshold of 5 and its labels are "Dentro de la
  frontera agrícola" / "Fuera de la frontera agrícola", and a farm's value for its layer is `0.82`
- **THEN** the cell reads "18% · Fuera de la frontera agrícola" in the flagged color

#### Scenario: Under the threshold

- **WHEN** Deforestación has a threshold of 2 and a farm's GFW value is `0.005`
- **THEN** the cell reads "Libre de deforestación", without a percentage

#### Scenario: A tiny finding with a threshold of 0

- **WHEN** Áreas protegidas is `avoid` with a threshold of 0 and a farm's value for its layer is
  `0.0004`
- **THEN** the cell reads "< 0,1% · Dentro de un área protegida", not "0% · …"

#### Scenario: A finding just above the threshold

- **WHEN** Frontera agrícola is `required` with a threshold of 5 and a farm's value is `0.9496`
- **THEN** the cell reads "> 5% · Fuera de la frontera agrícola", not "5% · …"

#### Scenario: Grouped header

- **WHEN** the analysis used GFW and TMF (Deforestación) and UPRA (Frontera agrícola)
- **THEN** the header shows "Deforestación" over the GFW and TMF columns and "Frontera agrícola"
  over the UPRA column, and the header over ID, Productor and Comentario spans those three columns

#### Scenario: Searching

- **WHEN** the user types "CO-0002" in the section's search
- **THEN** the table shows only that farm, and the footer row of counters is hidden

#### Scenario: Filtering a layer by result

- **WHEN** GFW has 3 farms "Libre de deforestación", 1 "Con deforestación" and 1 "Sin dato", and
  the user keeps only "Con deforestación" in GFW's menu
- **THEN** the table shows that farm, GFW's header shows the filled funnel, and the footer row of
  counters is hidden

#### Scenario: Filtering by comment

- **WHEN** 2 of 5 farms have a comment and the user keeps only "Sin comentario" in Comentario's menu
- **THEN** the table shows the 3 farms without a comment, the menu listed "Con comentario (2)" and
  "Sin comentario (3)", and the footer row of counters is hidden

## ADDED Requirements

### Requirement: A polygon's result can carry a comment

The user SHALL be able to add one comment per polygon to justify or give context to its results,
from the results table's Comentario column. A polygon without a comment SHALL show a "+ Agregar"
button there. A polygon with a comment SHALL show a message icon instead of the text; hovering the
icon or focusing it with the keyboard SHALL show the whole comment in a tooltip, keeping its line
breaks. The icon SHALL be a button named "Editar comentario".

Pressing "+ Agregar" or the icon SHALL open a modal titled "Comentario · Polígono n°<ID>" with the
producer, the note that the comment goes in the polygon's sheet of the report, the polygon's class
in each analysed category (as the report's sheet reads it), and a multi-line field labelled
"Comentario" with the polygon's current comment. The field SHALL accept at most 500 characters and
show how many are used ("87 / 500"). "Guardar" SHALL store the text without leading or trailing
whitespace; storing an empty or whitespace-only text SHALL delete the comment. "Eliminar
comentario" SHALL show only when the polygon already has a comment, and SHALL delete it without a
second confirmation. "Cancelar", the close button and Escape SHALL close the modal without changing
the comment.

Comments SHALL live only in the browser's flow state, by farm ID, with the rest of the flow: they
SHALL survive a change of the interface language, SHALL be lost on a page reload, SHALL NOT be sent
to the API and SHALL NOT be part of any usage event. Starting a new flow and changing the analysis
country SHALL drop every comment. A comment SHALL NOT change any result, class, counter or layer
filter.

#### Scenario: Adding a comment

- **WHEN** the user presses "+ Agregar" on CO-0002, types "Renovación del cafetal en 2022." and
  presses "Guardar"
- **THEN** the modal closes, and CO-0002's Comentario cell shows the message icon instead of
  "+ Agregar"

#### Scenario: Reading a comment

- **WHEN** CO-0002 has the comment "Renovación del cafetal en 2022." and the user hovers its icon,
  or focuses it with Tab
- **THEN** a tooltip shows "Renovación del cafetal en 2022."

#### Scenario: Editing a comment

- **WHEN** the user presses CO-0002's icon
- **THEN** the modal opens with "Renovación del cafetal en 2022." in the field, "31 / 500" under
  it, and "Eliminar comentario"

#### Scenario: Deleting a comment

- **WHEN** the user presses "Eliminar comentario" in CO-0002's modal
- **THEN** the modal closes and CO-0002 shows "+ Agregar" again

#### Scenario: Saving only spaces

- **WHEN** CO-0002 has a comment and the user replaces it with "   " and presses "Guardar"
- **THEN** CO-0002 has no comment

#### Scenario: Surrounding whitespace

- **WHEN** the user saves "  Acta adjunta.  "
- **THEN** the stored comment is "Acta adjunta."

#### Scenario: Over the limit

- **WHEN** the user types or pastes a text of 600 characters
- **THEN** the field keeps the first 500 and reads "500 / 500"

#### Scenario: Cancelling

- **WHEN** the user edits CO-0002's comment and presses "Cancelar" or Escape
- **THEN** CO-0002 keeps its earlier comment

#### Scenario: Changing the language

- **WHEN** CO-0002 has a comment and the user switches the interface to English
- **THEN** CO-0002 still has its comment, as written

#### Scenario: New flow

- **WHEN** the user starts a new flow, or confirms a change of country
- **THEN** no polygon has a comment
