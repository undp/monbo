## ADDED Requirements

### Requirement: Notices close on their own and stay clear of the footer

A success or information notice SHALL close by itself after 6 seconds; a warning or an error SHALL
stay until the user closes it. Notices SHALL show above the flow's step footer, never over it.
Success and information notices SHALL be announced politely (`role="status"`), and warnings and
errors as alerts (`role="alert"`), inside a live region that exists before any notice opens.

#### Scenario: A success notice

- **WHEN** a success notice opens and the user does nothing
- **THEN** it closes after 6 seconds

#### Scenario: A warning notice

- **WHEN** a warning notice opens and the user does nothing for a minute
- **THEN** it is still open

#### Scenario: A page with a step footer

- **WHEN** a notice opens on a page whose step footer is 72 px tall
- **THEN** the notice's bottom edge is above the footer
