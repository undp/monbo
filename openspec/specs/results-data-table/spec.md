# results-data-table Specification

## Purpose
TBD - created by archiving change results-data-table. Update Purpose after archive.
## Requirements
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

### Requirement: A sticky footer row hides what passes behind it

A results table's footer row that stays in view (see "Results tables render only the rows in view")
SHALL have an opaque background, the table's white, and a hairline along its top edge in the
flow's line color, so the rows that scroll behind it don't show through. At the end of the scroll
the footer SHALL sit after the last row, so no row stays hidden behind it.

#### Scenario: Rows behind the totals

- **WHEN** the stage 2 results hold enough farms to scroll, at 1440 × 900, and the page is not
  scrolled
- **THEN** the "Total" row is white with a line above it, and no text of the rows
  behind it shows through

#### Scenario: The end of the table

- **WHEN** the user scrolls to the table's end
- **THEN** the last farm's row is fully visible above the totals row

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

### Requirement: Rows without a value sort last

When a results table is sorted by a column, a row whose sort value is null (a result that could not be computed, or a crop or production not declared) SHALL go after every row with a value, whether the column is sorted ascending or descending. This holds for every results table, the layer results of the territorial analysis included.

#### Scenario: Sorted ascending or descending

- **WHEN** a column's values are 5, 2 and null and the user sorts it ascending, then descending
- **THEN** the order is 2, 5, null and then 5, 2, null

### Requirement: On a phone a results table can be a list of cards

Below 600 px wide, a results table whose page gives a card renderer SHALL show its rows as a list
of cards, one per row, in the same order and with the same search, column filters and sort that the
table would apply. The list SHALL be named like the table. From more than 100 rows on, only the
cards in view (and a few around) SHALL be rendered, as the table does. A page MAY give a summary,
which SHALL be shown above the cards. When no row passes the filters the page's empty message SHALL
be shown instead of the list. From 600 px up the table SHALL be shown as before. A table without a
card renderer SHALL stay a table at every width.

#### Scenario: Phone

- **WHEN** a results table with a card renderer and 5 rows is shown at 375 px
- **THEN** 5 cards are listed in the table's order, and no table is rendered

#### Scenario: Desktop

- **WHEN** the same table is shown at 1440 px
- **THEN** it is a table with its header row, and no card is rendered

#### Scenario: Many rows

- **WHEN** a results table with a card renderer and 500 rows is shown at 375 px
- **THEN** fewer than 500 cards are in the document, and scrolling the window renders the next ones

#### Scenario: Summary above the cards

- **WHEN** the page gives a summary and the table is shown at 375 px
- **THEN** the summary is shown above the first card

