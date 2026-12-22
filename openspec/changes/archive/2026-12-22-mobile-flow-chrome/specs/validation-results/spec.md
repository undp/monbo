## ADDED Requirements

### Requirement: The result tabs scroll when they don't fit

The validation result tabs SHALL scroll sideways when they don't fit their width, with scroll
buttons on touch screens too, and the selected tab SHALL be scrolled into view. The page SHALL NOT
scroll sideways because of them.

#### Scenario: Phone

- **WHEN** the validation results are opened at 375 px
- **THEN** the tabs "Listos", "Superpuestos" and "Con error de geometría" can be reached by
  scrolling the tab row, and the page has no horizontal scroll

#### Scenario: The selected tab is visible

- **WHEN** the validation results are opened at 375 px with `?status=error`
- **THEN** the "Con error de geometría" tab is scrolled into view and selected
