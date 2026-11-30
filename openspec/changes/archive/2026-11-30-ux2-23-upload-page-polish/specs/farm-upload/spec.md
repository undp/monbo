## ADDED Requirements

### Requirement: The upload table's ID is plain text

The upload table SHALL show each farm's ID in the table's text colour, not in the link blue,
since it opens nothing. The drawing method's area SHALL have a plain background, without a photo,
and a button of the flow's standard size.

#### Scenario: A listed farm

- **WHEN** the list shows farm F01
- **THEN** "F01" is drawn in the table's ink colour and does not look like a link

#### Scenario: The drawing area

- **WHEN** the user chooses "Dibujar en el mapa"
- **THEN** the area has a plain light background and its button has the size of the flow's other
  buttons
