## ADDED Requirements

### Requirement: Search fields are named

Every search field of the web SHALL have an accessible name, not only a placeholder. A search field
without its own name SHALL be named by its placeholder.

#### Scenario: The results search

- **WHEN** a screen reader reaches the stage 1 results search, whose placeholder reads "Buscar
  polígono o productor"
- **THEN** it announces the field as "Buscar polígono o productor"
