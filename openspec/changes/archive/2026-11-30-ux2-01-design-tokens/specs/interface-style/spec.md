## ADDED Requirements

### Requirement: Secondary and status texts meet AA contrast

The web's secondary text color (subtitles, table headers, helper texts), the "Listo" status text,
the overlap warning text and the start page's category chips SHALL have a contrast of at least
4.5:1 against every background the app draws them on. They SHALL be defined once, as tokens, and
components SHALL read them from there.

#### Scenario: A table header

- **WHEN** the validation results table shows its column headers in the secondary color
- **THEN** the headers have at least 4.5:1 contrast against the table's white background

#### Scenario: The "Listo" badge

- **WHEN** a farm passes the validation and its status reads "Listo"
- **THEN** the green text has at least 4.5:1 contrast against the badge's light green background

#### Scenario: The start page's category chips

- **WHEN** the start page shows "Deforestación", "Áreas protegidas" and "Frontera agrícola"
- **THEN** each chip's text has at least 4.5:1 contrast against its tint

### Requirement: The six type sizes are defined once

The web SHALL define its six font sizes (12, 14, 16, 20, 28 and 42 px) in one module, and every
text variant of the theme SHALL resolve to one of them. A test SHALL fail when a swept source file
sets a font size outside the six.

#### Scenario: A theme heading

- **WHEN** a component renders `Typography` with the `h1` variant and no size of its own
- **THEN** its font size is 42 px

#### Scenario: A size off the scale

- **WHEN** a swept file sets `fontSize: 13.5`
- **THEN** the type-scale test fails and names the file, the line and 13.5
