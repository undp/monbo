## ADDED Requirements

### Requirement: On a phone the drawing map is taller and the missing data is one line

Below 600 px wide the drawing map SHALL be half as tall as the screen, and never less than 300 px.
There, the dialog's footer SHALL say how many fields are still missing in one line instead of
listing them; the list SHALL stay in the footer for screen readers, and the add button's
accessible description SHALL still name every missing field. From 600 px up the footer SHALL list
the missing fields as before.

#### Scenario: Phone

- **WHEN** the drawing dialog is opened at 375×812 for a new farm with 5 required fields empty
- **THEN** the map is at least 406 px tall and the footer shows "Faltan 5 datos." in one line

#### Scenario: Screen reader

- **WHEN** the same dialog is read by a screen reader
- **THEN** the "Agregar" button's description names the 5 missing fields

#### Scenario: Desktop

- **WHEN** the drawing dialog is opened at 1440 px with fields missing
- **THEN** the footer lists them as "Faltan datos: …"

### Requirement: Touch screens get touch wording in the drawing dialog

On a screen without hover and with a coarse pointer, the drawing instructions, the "Cómo dibujar"
steps and the coordinates hint SHALL say "Toca" where they say "Haz clic", and SHALL explain
deleting a vertex by selecting it and pressing "Borrar vértice" instead of a right-click. Other
screens SHALL keep the current wording.

#### Scenario: Phone

- **WHEN** the drawing dialog is opened on a touch screen in polygon mode
- **THEN** the instructions start with "Toca el mapa"

#### Scenario: Mouse

- **WHEN** the drawing dialog is opened with a mouse in polygon mode
- **THEN** the instructions start with "Haz clic en el mapa"
