## ADDED Requirements

### Requirement: Screen-reader-only text takes no room

Text that only screen readers read SHALL be drawn in a box of 1 px by 1 px, clipped, and SHALL NOT
widen or lengthen the page on any screen. Every such text of the web SHALL use one shared style.
At 375 px the report page SHALL NOT scroll horizontally.

#### Scenario: The report page on a phone

- **WHEN** at 375 px the user opens `/report-generation` with analysis results
- **THEN** the page is 375 px wide, with no horizontal scroll and no blank strip at its right

#### Scenario: The preview's stale notice is announced

- **WHEN** at 375 px the user changes the choice after the preview is shown
- **THEN** screen readers hear "La vista previa no refleja los últimos cambios." from a status
  region of 1 px by 1 px, and the page still has no horizontal scroll
