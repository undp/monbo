## ADDED Requirements

### Requirement: The report page and the methodology page are on the type scale

The report page (`/report-generation`, its controls and preview panel) and the methodology page
(`/documentation`) SHALL use only the six sizes of the type scale. The methodology page's title SHALL
be 28 px below the `md` breakpoint and 42 px from it up. Its section headings SHALL be 28 px. The
preview panel's empty-state illustration SHALL keep its 56 px through its width and height. The PDF
report the page downloads SHALL keep its own sizes.

#### Scenario: Methodology title

- **WHEN** the user opens `/documentation` on a 1366 px wide screen
- **THEN** the page title is 42 px and each section heading 28 px

#### Scenario: Methodology on a phone

- **WHEN** the user opens `/documentation` on a 390 px wide screen
- **THEN** the page title and the section headings are 28 px

#### Scenario: The preview's empty state

- **WHEN** the user opens the report page before generating a preview
- **THEN** the document illustration is 56 px wide and tall
