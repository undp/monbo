## ADDED Requirements

### Requirement: On a phone the results are cards

Below 600 px wide stage 2's results SHALL be a list of cards, one per farm, each showing the farm's
ID and producer, then each analysed category with its layers, each layer with the same result the
table's cell shows, and the farm's justification control. Above the cards a summary SHALL list each
analysed layer, grouped by category, with the same result counts as the table's "Total" row, and
SHALL be hidden while a search or a filter narrows the list. Between the summary and the cards the
user SHALL choose one analysed layer (the same choice as the map's, kept in `?selectedMap=`) and a
chip: "Todas", the category's flagged label, its ok label, and "Sin dato" only when that layer has
farms without data. Each chip SHALL show how many farms it lists, and choosing one SHALL list only
the farms of that class for the chosen layer. "Todas" SHALL be chosen when the page opens. No card
SHALL show a verdict for the farm as a whole.

#### Scenario: A drawn parcel on a phone

- **WHEN** stage 2's results for one farm "E1-001" and the layers GFW, TMF and MOCUPP are opened at
  375 px
- **THEN** one card shows "E1-001", its producer, "Deforestación" and each of the three layers with
  its result pill, and no element of the page ends beyond 375 px

#### Scenario: Filtering by a layer's result

- **WHEN** at 375 px the user chooses the layer "GFW 2020-2023" and its flagged chip
- **THEN** only the farms flagged by GFW are listed, and the chip's count equals their number

#### Scenario: Summary

- **WHEN** stage 2's results are opened at 375 px without a search
- **THEN** above the cards each layer is listed with the counts its "Total" cell shows on the table

#### Scenario: Searching hides the summary

- **WHEN** a search narrows the list at 375 px
- **THEN** the summary is hidden and the cards show the matching farms

#### Scenario: Justification from a card

- **WHEN** the user taps "+ Agregar" on a card
- **THEN** the justification modal for that farm opens, as from the table's cell
