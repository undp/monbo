## ADDED Requirements

### Requirement: The results table labels its totals and links to how to read the layers

The stage 2 results table's footer row of counters SHALL be labelled "Total sin observaciones" in
its Productor cell, so the counters under the layer columns read as totals. The label SHALL be
generic, since each category names its `ok` result differently. The cell of the category row over
the ID and Productor columns SHALL hold one link, "Cómo leer cada capa", to the methodology's layers
section (`/documentation#layers`, in the UI's language), opening in a new tab. The table SHALL have
no per-row explanation of why layers disagree.

#### Scenario: The total row

- **WHEN** the results show the footer row of counters, with 3 farms free of deforestation in GFW
- **THEN** the row reads "Total sin observaciones" under Productor and "3" under GFW

#### Scenario: The footer row is hidden

- **WHEN** the user searches a farm
- **THEN** neither the counters nor "Total sin observaciones" show

#### Scenario: How to read the layers

- **WHEN** the user presses "Cómo leer cada capa" above the ID and Productor headers
- **THEN** the methodology's layers section opens in a new tab
