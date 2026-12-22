## ADDED Requirements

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
