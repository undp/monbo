## ADDED Requirements

### Requirement: Every flow page ends with one step footer

The flow's pages SHALL move forward through one shared footer, fixed to the bottom of the viewport.
The footer SHALL show the page's counts at its left and its actions at its right: at most one
"back" link, and exactly one filled blue button, named with a verb and an object (never
"Continuar"). Only the report page MAY add a second, outlined, button. When the filled button is
off, the footer SHALL say why next to the counts, and the button SHALL point at that text as its
description. The page SHALL leave room under its content at least as tall as the footer, so its
last row can always be scrolled above the footer.

#### Scenario: The button is off

- **WHEN** a flow page's footer has its button off with the reason "Elige al menos una capa."
- **THEN** the footer shows "Elige al menos una capa." at its left, and the button's accessible
  description is that text

#### Scenario: The end of a long page

- **WHEN** a flow page with a footer is scrolled to its end
- **THEN** its last row is fully visible above the footer

#### Scenario: One filled button

- **WHEN** any flow page shows its footer
- **THEN** the footer has exactly one contained (filled) button
