## MODIFIED Requirements

### Requirement: Results tables render only the rows in view

The results tables of stage 1 and stage 2 SHALL keep every row reachable without rendering them all:
from 100 rows on, only the rows in view in the browser window (and a few around them) SHALL be in the
page, each row measured once drawn so wrapped texts keep their height. The table SHALL tell assistive
technology how many rows it has in total and where each rendered row sits.

The tables SHALL scroll with the page: neither the table nor its section SHALL have a height cap or a
vertical scroller of its own, so the mouse wheel over a table scrolls the page. From the `md`
breakpoint (900 px) up, the header SHALL stay in view under the application header while the page
scrolls, with the category row above it when the table has one, and a footer row, when the table has
one, SHALL stay in view above the step footer (at the window's bottom when the page has none). Below
`md` the table MAY scroll sideways inside its frame, and its header then scrolls with the page.

#### Scenario: A long list

- **WHEN** the results hold 5,000 farms
- **THEN** fewer than 100 rows are in the page, the table announces 5,000 rows, and scrolling the
  page shows the next rows under the same header

#### Scenario: A short list

- **WHEN** the results hold 12 farms
- **THEN** all 12 rows are in the page

#### Scenario: The wheel over the table

- **WHEN** the stage 1 results hold 200 farms and the user turns the mouse wheel over the table
- **THEN** the page scrolls, the table's header stays under the application header, and no part of
  the table scrolls on its own

#### Scenario: The footer row on stage 2

- **WHEN** the stage 2 results show their footer row of counters and the page is scrolled to the
  table's middle
- **THEN** the footer row is visible just above the step footer

### Requirement: Column menus sort and filter like a spreadsheet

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

#### Scenario: Sorting from the menu

- **WHEN** the user opens Productor's menu
- **THEN** it shows no "Ordenar de A a Z" nor "Ordenar de Z a A", and pressing the "Productor" header
  still sorts the table

#### Scenario: Clearing a column

- **WHEN** Productor's filter hides two producers and the user presses "Limpiar" in its menu
- **THEN** their rows come back
