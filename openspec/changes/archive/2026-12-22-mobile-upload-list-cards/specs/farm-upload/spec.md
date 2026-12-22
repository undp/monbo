## ADDED Requirements

### Requirement: On a phone the upload list's farms are cards

Below 600 px wide, each block of the upload list SHALL show its farms as a list of cards instead
of the table described in "The upload is a list of farms from several sources", one card per farm
in the same order. The list SHALL be named like the table ("Parcelas de <archivo>", or "Parcelas
dibujadas"). A card SHALL show the farm's ID as its title, in the table's text colour ("—" when the
farm has no ID), its producer, its type and its state (see "Rows with problems are marked in the
list") in the state's colour, and a line with its crop and its production (with its unit) when it
has them. A card SHALL have the delete button, and a drawn farm's card SHALL also have the edit
button, with the same accessible names as the table's buttons.

A farm with problems of its own SHALL show the problem icon beside its ID and its problems as
visible text in the card, the other-country message first, without needing to hover or focus
anything. Its card SHALL be tinted with the warning background when the farm only lacks mandatory
data, and with the error background otherwise. An "Excluida" farm's card SHALL be drawn in the
muted text colour. A card without problems of its own SHALL show no icon, no problem text and no
tint.

The list SHALL scroll inside its block, and from 100 farms on only the cards in view (and a few
around) SHALL be in the page; each card in the page SHALL tell screen readers its position and the
list's total. From 600 px up the table SHALL be shown as before.

#### Scenario: Phone

- **WHEN** the upload page lists an Excel of 3 farms at 375 px
- **THEN** the block "Parcelas de fincas.xlsx" is a list of 3 cards in the file's order, and no
  table is rendered

#### Scenario: Desktop

- **WHEN** the same list is shown at 1440 px
- **THEN** it is the table with its header row, and no card is rendered

#### Scenario: A card's content

- **WHEN** farm F01 of producer Ana, a polygon of Cacao with 48,5 kg, is listed at 375 px and its
  file can be uploaded
- **THEN** its card shows "F01", "Ana", "Polígono", "Cargada" in the green of good states, and
  "Cacao · 48,5 kg"

#### Scenario: Problems are readable without a tooltip

- **WHEN** an Excel of 3 farms whose second farm has malformed coordinates is listed at 375 px
- **THEN** the second card shows the error icon, the error tint, "Con error" and the coordinates
  error as text, and the other two cards read "Excluida" in the muted colour

#### Scenario: Actions on a card

- **WHEN** a drawn farm M01 and an Excel farm F02 are listed at 375 px
- **THEN** M01's card has the buttons "Editar M01" and "Quitar M01 de la lista", F02's card has
  only "Quitar F02 de la lista", and pressing it removes F02 from the list

#### Scenario: A long file on a phone

- **WHEN** the user drops an Excel of 2000 farms at 375 px
- **THEN** its list has fewer than 100 cards in the page, the first one is the file's first farm,
  and each card tells screen readers it is one of 2000
