## ADDED Requirements

### Requirement: The validation section explains the country alert

The documentation's validation section SHALL explain, in Spanish and English, inside its collapsible details on reviewing results, that a farm outside its declared country or across a border gets an alert, that the borders are approximate (Natural Earth 1:50m), and that the alert neither makes the farm not valid nor leaves it out of the analysis. The Spanish text with every details block closed SHALL stay within its 1,400-word cap.

#### Scenario: Reading the validation section

- **WHEN** a reader opens "Más detalle: estados y nuevas cargas" in the validation section
- **THEN** it explains the country alert, its approximate borders, and that it doesn't block the analysis

#### Scenario: Word cap

- **WHEN** the documentation tests count the Spanish words with every details block closed
- **THEN** the count is unchanged by this change and within 1,400
