## ADDED Requirements

### Requirement: Text uses a six-size type scale

Every text size of the web app SHALL be one of six sizes: 12, 14, 16, 20, 28 and 42 px. This holds
for the start page, the flow, the methodology page and the admin, and for the size of an icon glyph
set through `fontSize`. A decorative illustration larger than 42 px SHALL be sized by its width and
height, not by its font size. The PDF report built in the browser is outside this rule: it keeps its
own scale in points. A guard test SHALL fail when a swept source file sets a size off the scale,
whether through `fontSize` (a number, a `"<N>px"` string, or a responsive object) or through a
`font:` shorthand.

#### Scenario: A page title

- **WHEN** the user opens the validation results on a 1366 px wide screen
- **THEN** the page title "Valida tus polígonos" is 28 px

#### Scenario: A table header

- **WHEN** the user looks at a results table's column headers
- **THEN** they are 12 px

#### Scenario: An off-scale size in a swept file

- **WHEN** a developer writes `fontSize: 13` in a component of the flow and runs the web tests
- **THEN** the type-scale test fails and names that file, line and value

#### Scenario: The PDF report

- **WHEN** the user downloads the PDF report
- **THEN** its texts keep the report's own sizes in points
