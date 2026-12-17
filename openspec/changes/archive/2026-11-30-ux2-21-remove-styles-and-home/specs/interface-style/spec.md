## ADDED Requirements

### Requirement: Removing has one look, and a destructive answer is not blue

Every text action that removes something from the user's list ("Quitar todos", "Quitar archivo")
SHALL use one style: a small text button in the error colour with a delete icon, at least 32 px
high, with at least 4.5:1 contrast. In a confirmation dialog, the answer that discards the user's
work SHALL use the error colour, never the primary blue.

#### Scenario: Removing on the upload step

- **WHEN** the list has a KMZ with problems
- **THEN** "Quitar todos" and the notice's "Quitar archivo" look the same: red text with a delete
  icon

#### Scenario: Changing the country after an analysis

- **WHEN** the user picks another country after an analysis and the confirmation opens
- **THEN** "Empezar de nuevo" is drawn in the error colour and "Cancelar" stays outlined
