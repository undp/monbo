## ADDED Requirements

### Requirement: The upload methods are a radio group

The line under the methods' title SHALL read "Elige cómo cargarlos. Después puedes sumar otro
método." ("Choose how to upload them. You can add another method afterwards."). The four methods
SHALL be exposed to assistive technology as a radio group named by the section's title ("¿Cómo
tienes tus polígonos o puntos?"), each method a radio button checked when it is the selected one.
Only the selected method SHALL be in the page's tab order. With the focus on a method, the right
and down arrow keys SHALL select and focus the next method, and the left and up arrow keys the
previous one, wrapping from the last to the first and back. Clicking a method or pressing Space on
it SHALL select it. Selecting a method SHALL NOT drop anything already listed.

#### Scenario: Assistive technology

- **WHEN** a screen reader reaches the methods with the Excel template selected
- **THEN** it announces a radio group "¿Cómo tienes tus polígonos o puntos?" with four radio
  buttons, "Plantilla Excel" checked

#### Scenario: Arrow keys

- **WHEN** the focus is on "Plantilla Excel" and the user presses the right arrow
- **THEN** "Archivo geográfico" is selected and focused, and its steps show below

#### Scenario: Wrapping around

- **WHEN** the focus is on "Plantilla Excel" and the user presses the left arrow
- **THEN** "Dibujar en el mapa" is selected and focused

#### Scenario: One tab stop

- **WHEN** the user tabs into the methods
- **THEN** the focus lands on the selected method, and the next Tab leaves the group
