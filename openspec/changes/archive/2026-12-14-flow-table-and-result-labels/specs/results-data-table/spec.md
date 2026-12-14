## ADDED Requirements

### Requirement: A sticky footer row hides what passes behind it

A results table's footer row that stays in view (see "Results tables render only the rows in view")
SHALL have an opaque background, the table's white, and a hairline along its top edge in the
flow's line color, so the rows that scroll behind it don't show through. At the end of the scroll
the footer SHALL sit after the last row, so no row stays hidden behind it.

#### Scenario: Rows behind the totals

- **WHEN** the stage 2 results hold enough farms to scroll, at 1440 × 900, and the page is not
  scrolled
- **THEN** the "Total sin observaciones" row is white with a line above it, and no text of the rows
  behind it shows through

#### Scenario: The end of the table

- **WHEN** the user scrolls to the table's end
- **THEN** the last farm's row is fully visible above the totals row
