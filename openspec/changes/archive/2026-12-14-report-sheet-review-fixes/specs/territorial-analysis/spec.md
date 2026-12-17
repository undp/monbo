## MODIFIED Requirements

### Requirement: A polygon's result can carry a comment

The user SHALL be able to add one comment per polygon to justify or give context to its results,
from the results table's Comentario column. A polygon without a comment SHALL show a "+ Agregar"
button there. A polygon with a comment SHALL show a message icon instead of the text; hovering the
icon or focusing it with the keyboard SHALL show the whole comment in a tooltip, keeping its line
breaks. The icon SHALL be a button named "Editar comentario del polígono <ID>", and the "+ Agregar"
button SHALL be named "Agregar comentario al polígono <ID>", so each row's button is told apart by
its polygon.

Pressing "+ Agregar" or the icon SHALL open a modal titled "Comentario · Polígono <ID>" ("Comment · Polygon <ID>" in English, with no "n°" or "no." before the ID) with the
producer, the note that the comment goes in the polygon's sheet of the report, the polygon's class
in each analysed category (as the report's sheet reads it), and a multi-line field labelled
"Comentario" with the polygon's current comment. The field SHALL accept at most 500 characters and
show how many are used ("87 / 500"). "Guardar" SHALL store the text without leading or trailing
whitespace; storing an empty or whitespace-only text SHALL delete the comment. "Eliminar
comentario" SHALL show only when the polygon already has a comment, and SHALL delete it without a
second confirmation. "Cancelar", the close button and Escape SHALL close the modal without changing
the comment.

Comments SHALL live only in the browser's flow state, by farm ID, with the rest of the flow: they
SHALL survive a change of the interface language, SHALL be lost on a page reload, SHALL NOT be sent
to the API and SHALL NOT be part of any usage event. Starting a new flow and changing the analysis
country SHALL drop every comment. A comment SHALL NOT change any result, class, counter or layer
filter.

#### Scenario: Adding a comment

- **WHEN** the user presses "+ Agregar" on CO-0002, types "Renovación del cafetal en 2022." and
  presses "Guardar"
- **THEN** the modal closes, and CO-0002's Comentario cell shows the message icon instead of
  "+ Agregar"

#### Scenario: Reading a comment

- **WHEN** CO-0002 has the comment "Renovación del cafetal en 2022." and the user hovers its icon,
  or focuses it with Tab
- **THEN** a tooltip shows "Renovación del cafetal en 2022."

#### Scenario: Editing a comment

- **WHEN** the user presses CO-0002's icon
- **THEN** the modal opens with "Renovación del cafetal en 2022." in the field, "31 / 500" under
  it, and "Eliminar comentario"

#### Scenario: Deleting a comment

- **WHEN** the user presses "Eliminar comentario" in CO-0002's modal
- **THEN** the modal closes and CO-0002 shows "+ Agregar" again

#### Scenario: Saving only spaces

- **WHEN** CO-0002 has a comment and the user replaces it with "   " and presses "Guardar"
- **THEN** CO-0002 has no comment

#### Scenario: Surrounding whitespace

- **WHEN** the user saves "  Acta adjunta.  "
- **THEN** the stored comment is "Acta adjunta."

#### Scenario: Over the limit

- **WHEN** the user types or pastes a text of 600 characters
- **THEN** the field keeps the first 500 and reads "500 / 500"

#### Scenario: Cancelling

- **WHEN** the user edits CO-0002's comment and presses "Cancelar" or Escape
- **THEN** CO-0002 keeps its earlier comment

#### Scenario: Changing the language

- **WHEN** CO-0002 has a comment and the user switches the interface to English
- **THEN** CO-0002 still has its comment, as written

#### Scenario: New flow

- **WHEN** the user starts a new flow, or confirms a change of country
- **THEN** no polygon has a comment

#### Scenario: The modal's title

- **WHEN** the user opens the comment modal of polygon QA-G-101, in Spanish and then in English
- **THEN** it is titled "Comentario · Polígono QA-G-101", and then "Comment · Polygon QA-G-101"
