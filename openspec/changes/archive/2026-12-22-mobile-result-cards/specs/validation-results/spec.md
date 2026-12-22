## ADDED Requirements

### Requirement: On a phone each validated farm is a card

Below 600 px wide each farm of the validation results SHALL be a card showing its ID, its producer,
its status with the same action the table's status cell offers, and one line with its type, crop,
production and area. The ID SHALL be a button that opens the farm's detail, as a row click does on
the table. The tabs SHALL keep choosing which farms are listed.

#### Scenario: A ready farm

- **WHEN** the validation results with farm "E1-001" (Ana Lucía Mora, Café, polygon) are opened at
  375 px
- **THEN** a card shows "E1-001", "Ana Lucía Mora", its status "Listo" and a line with "Polígono",
  "Café", its production and its area

#### Scenario: Opening the detail

- **WHEN** the user taps "E1-001" on its card
- **THEN** the farm's detail opens, as when its row is clicked on the table

#### Scenario: An overlapping farm

- **WHEN** a farm with an overlap is listed on the "Superpuestos" tab at 375 px
- **THEN** its card shows the status action that opens the overlap review
