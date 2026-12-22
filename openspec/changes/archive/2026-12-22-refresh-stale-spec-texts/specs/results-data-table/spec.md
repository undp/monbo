## REMOVED Requirements

### Requirement: Column menus sort and filter like a spreadsheet

**Reason**: The menus don't sort (since `ux2-12`), so the name contradicted the requirement; it is
replaced, unchanged in substance, by "Column menus filter like a spreadsheet", whose scenario "No
sorting in the menu" replaces "Sorting from the menu".

**Migration**: None: the behaviour doesn't change.

## ADDED Requirements

### Requirement: Column menus filter like a spreadsheet

A column that filters SHALL have a button in its header, named "Filtrar <column>", announced as
opening a dialog, that opens a menu with, from top to bottom:
- a search box that narrows the list below by text, ignoring case and accents;
- "(Seleccionar todo)", which ticks or unticks every value the search lists, and shows as ticked,
  indeterminate or unticked;
- the column's distinct values, each with a checkbox and how many rows have it, ticked unless the
  column's filter hides it; at most 200 are listed, with a note saying how many there are and to
  search for the rest; a row without a value is listed as "(Vacías)";
- "Limpiar", which removes the column's filter, and "Aplicar", which hides the rows whose value is
  not ticked. With text in the search box, "Aplicar" SHALL keep only the ticked values the search
  lists. "Aplicar" SHALL be off while no value is ticked.

The menu SHALL NOT offer sorting. A column that sorts SHALL sort when its header's name is pressed:
ascending, then descending, then back to the table's order. The header's sort target and the filter
button SHALL each be at least 24 × 24 px. A value that appears in the table after a filter was
applied SHALL show. The filters SHALL combine with each other and with the page's search.

#### Scenario: Hiding one value

- **WHEN** the user opens Productor's menu, unticks "Ana Gómez" and presses "Aplicar"
- **THEN** Ana Gómez's rows leave the table and every other row stays

#### Scenario: Searching inside the menu

- **WHEN** the user types "coop" in Productor's menu and presses "Aplicar"
- **THEN** only the producers whose name contains "coop" stay in the table

#### Scenario: Nothing ticked

- **WHEN** the user unticks "(Seleccionar todo)" in a column's menu
- **THEN** "Aplicar" is off

#### Scenario: No sorting in the menu

- **WHEN** the user opens Productor's menu
- **THEN** it shows no "Ordenar de A a Z" nor "Ordenar de Z a A", and pressing the "Productor" header
  still sorts the table

#### Scenario: Clearing a column

- **WHEN** Productor's filter hides two producers and the user presses "Limpiar" in its menu
- **THEN** their rows come back
