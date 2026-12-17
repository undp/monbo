## MODIFIED Requirements

### Requirement: A stage page opens at its top

Opening a flow page, from the stepper, a footer button or the header, SHALL show the page from its
top, with the flow header and the stepper in view. Changing only the page's query (a tab, a
filter, the map view) SHALL NOT move the page.

#### Scenario: From the validation results to the layers

- **WHEN** the user has scrolled to the bottom of the validation results and opens the layers page
- **THEN** the layers page shows from its top, with the stepper in full

#### Scenario: Changing the validation tab

- **WHEN** the user switches from "Superpuestos" to "Listos"
- **THEN** the page doesn't scroll
