# results-data-table Specification

## Purpose
TBD - created by archiving change results-data-table. Update Purpose after archive.
## Requirements
### Requirement: Results tables render only the rows in view

The results tables of stage 1 and stage 2 SHALL keep every row reachable without rendering them all:
from 100 rows on, only the rows in view (and a few around them) SHALL be in the page, each row
measured once drawn so wrapped texts keep their height. The table SHALL tell assistive technology
how many rows it has in total and where each rendered row sits. The header SHALL stay at the top
of the table's frame while its rows scroll, with the category row above it when the table has one,
and a footer row, when the table has one, SHALL stay at the bottom of the frame. The frame SHALL be
the table's only scroller.

#### Scenario: A long list

- **WHEN** the results hold 5,000 farms
- **THEN** fewer than 100 rows are in the page, the table announces 5,000 rows, and scrolling the
  frame shows the next rows under the same header

#### Scenario: A short list

- **WHEN** the results hold 12 farms
- **THEN** all 12 rows are in the page

### Requirement: Column menus sort and filter like a spreadsheet

A column that filters SHALL have a button in its header, named "Filtrar <column>", that opens a
menu with, from top to bottom:
- when the column sorts, "Ordenar de A a Z" and "Ordenar de Z a A" ("Ordenar de menor a mayor" and
  "Ordenar de mayor a menor" for a numeric column), each sorting the table and closing the menu;
- a search box that narrows the list below by text, ignoring case and accents;
- "(Seleccionar todo)", which ticks or unticks every value the search lists, and shows as ticked,
  indeterminate or unticked;
- the column's distinct values, each with a checkbox and how many rows have it, ticked unless the
  column's filter hides it; at most 200 are listed, with a note saying how many there are and to
  search for the rest; a row without a value is listed as "(Vacías)";
- "Limpiar", which removes the column's filter, and "Aplicar", which hides the rows whose value is
  not ticked. With text in the search box, "Aplicar" SHALL keep only the ticked values the search
  lists. "Aplicar" SHALL be off while no value is ticked.

A column that sorts SHALL also sort when its header's name is pressed: ascending, then descending,
then back to the table's order. A value that appears in the table after a filter was applied SHALL
show. The filters SHALL combine with each other and with the page's search.

#### Scenario: Hiding one value

- **WHEN** the user opens Productor's menu, unticks "Ana Gómez" and presses "Aplicar"
- **THEN** Ana Gómez's rows leave the table and every other row stays

#### Scenario: Searching inside the menu

- **WHEN** the user types "coop" in Productor's menu and presses "Aplicar"
- **THEN** only the producers whose name contains "coop" stay in the table

#### Scenario: Nothing ticked

- **WHEN** the user unticks "(Seleccionar todo)" in a column's menu
- **THEN** "Aplicar" is off

#### Scenario: Sorting from the menu

- **WHEN** the user presses "Ordenar de Z a A" in Productor's menu
- **THEN** the rows are ordered by producer from Z to A and the menu closes

#### Scenario: Clearing a column

- **WHEN** Productor's filter hides two producers and the user presses "Limpiar" in its menu
- **THEN** their rows come back

### Requirement: Column filter lists cascade

A column's menu SHALL list, with their counts, only the values of the rows that pass the filters of
the other columns and the page's search; its own filter SHALL NOT narrow its own list, so a hidden
value stays listed, unticked.

#### Scenario: Two filters

- **WHEN** GFW's filter keeps only "Con deforestación", and the user opens Productor's menu
- **THEN** the menu lists only the producers of farms with deforestation on GFW, with their counts,
  and GFW's own menu still lists "Libre de deforestación", unticked

### Requirement: An active filter shows in its header

The filter button of a column whose filter hides at least one of the table's rows SHALL show a
filled funnel and be named "Filtrar <column> (filtro aplicado)". A column whose filter hides none
of the rows on screen SHALL show the plain funnel.

#### Scenario: A filter applied

- **WHEN** the user hides one producer
- **THEN** Productor's header shows the filled funnel, and the other headers the plain one

### Requirement: Column filters last while the page is open

Column filters and the column sort SHALL be kept in the page's state, not in the URL. They SHALL
last while the page stays open and SHALL be dropped when the user leaves it. The downloads SHALL
keep exporting every result, whatever the filters, as they do with the search.

#### Scenario: Leaving and coming back

- **WHEN** the user filters the stage 2 table, goes to the report and comes back
- **THEN** the table shows every farm again

#### Scenario: Downloading while filtering

- **WHEN** the table is filtered to 3 of 40 farms and the user downloads the Excel
- **THEN** the file holds the 40 farms

### Requirement: An empty result keeps the header

When no row passes the search and the filters, the table SHALL keep its header, with its filter
buttons, over one row that says nothing matches, so the user can change or clear the filters.

#### Scenario: Nothing matches

- **WHEN** the page's search finds no farm
- **THEN** the header stays with its filter buttons, over a row that says no row matches

### Requirement: Table texts are translated

Every text of the column menus and the filter buttons SHALL come from i18next, with its key in
`es` and `en`.

#### Scenario: English menu

- **WHEN** the UI is in English and the user opens a column's menu
- **THEN** it reads "Sort A to Z", "Search", "(Select all)", "Clear" and "Apply"

