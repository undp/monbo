## ADDED Requirements

### Requirement: Keyboard focus has one ring

Every control that can receive the keyboard focus SHALL show the same focus ring: a solid 3 px
outline in the site's blue (`#0d64a0`), separated from the control, or drawn just inside its edge
where the control touches a container that clips it. On the dark surfaces (the start page's header
and hero, and the flow header) the ring SHALL be white. The ring SHALL have at least 3:1 contrast
against the surface it is drawn on.

The ring SHALL show only for keyboard focus (`:focus-visible` or MUI's `Mui-focusVisible`), never
for a mouse click. A text field SHALL keep its blue border as its focus, without the ring. The ring
SHALL be defined once, and no component SHALL define a focus outline of its own or remove the ring
without drawing it on another element.

#### Scenario: The header's country selector

- **WHEN** a keyboard user tabs to the country selector on `/territorial-analysis`
- **THEN** it shows the 3 px blue ring

#### Scenario: The start page's header

- **WHEN** a keyboard user tabs through the header and the hero's link on the start page
- **THEN** each control shows the 3 px ring in white

#### Scenario: A completed stage in the stepper

- **WHEN** a keyboard user tabs to stage 1 in the flow header
- **THEN** it shows the 3 px ring in white

#### Scenario: A mouse click

- **WHEN** the user clicks a button, a card or a checkbox with the mouse
- **THEN** no ring shows

#### Scenario: The download dialog's cards

- **WHEN** a keyboard user moves through the formats of the "Formato" dialog with the arrow keys
- **THEN** the focused card shows the 3 px blue ring, and not a pale shadow

#### Scenario: An item inside a menu

- **WHEN** a keyboard user opens the language menu and moves to "English"
- **THEN** the ring is drawn inside the item, whole, not cut by the menu's edge

#### Scenario: A text field

- **WHEN** a keyboard user tabs to a text field
- **THEN** its border turns blue and no ring shows around it

#### Scenario: A component with its own focus outline

- **WHEN** a developer adds a component with its own focus outline and runs the web tests
- **THEN** a test fails and names that file

### Requirement: Blue operates and green reports

Blue SHALL be the color of everything the user operates: buttons, links, fields, checkboxes, radio
buttons, switches and chosen options. Green SHALL be the color of progress, completed stages, good
states and the brand. The country chosen for the analysis or for the methodology SHALL stay green,
as part of the brand. Destructive actions keep the error color, and the results keep their own
colors.

#### Scenario: A ticked layer

- **WHEN** the user ticks a layer on `/territorial-analysis/layers`
- **THEN** its checkbox and its card's border are blue

#### Scenario: A completed stage

- **WHEN** stage 1 has results and the user is on stage 2
- **THEN** stage 1's dot and the bar after it are green

#### Scenario: The chosen country

- **WHEN** the user chooses Colombia on the start page
- **THEN** its pill is dark green, and "Empezar en Colombia" is blue

### Requirement: Components inherit Monbo's colors

The web's theme SHALL carry Monbo's colors, so a component that sets none of its own takes them: the
site's blue as the primary color, its ink as the text color and its muted color as the secondary
text. The colors shared by the start page and the flow SHALL be defined once. The previous blue
(`#03689E`) and the previous text color (`#3A3541`) SHALL NOT appear in the web's source outside the
PDF report.

Each text color of the theme SHALL have at least 4.5:1 contrast against the backgrounds the app
draws it on: white, the page background, the theme's default background, the light blue and the mint.

#### Scenario: A component with no style of its own

- **WHEN** a screen shows a checkbox, a link or a spinner without setting its color
- **THEN** it is painted in `#0d64a0`

#### Scenario: A secondary text on light blue

- **WHEN** an unstyled secondary text is drawn on the light blue (`#e8f1fa`)
- **THEN** its contrast is at least 4.5:1

#### Scenario: The PDF report

- **WHEN** the user downloads the PDF report
- **THEN** its colors are the same as before

### Requirement: Every field shares one look

Every outlined field of the web (text, select, autocomplete and search) SHALL have 10 px round
corners, a white background and the site's field border, without the screen asking for it. The border
SHALL turn blue on focus. A field with an error SHALL be red (border, label and helper text), also
while it is focused.

#### Scenario: An admin field

- **WHEN** an admin opens the form of a new layer
- **THEN** its fields look like those of the manual farm form

#### Scenario: An error while typing

- **WHEN** a field has an error and the user focuses it to fix it
- **THEN** its border and its label are red, not blue

### Requirement: A disabled button is legible

A disabled button SHALL use Monbo's colors, not the framework's gray: muted text, on the hairline
color when the button is filled and with a hairline border when it is outlined. Its text SHALL have
at least 4.5:1 contrast against its background. A button that shows a spinner in its center while it
loads SHALL keep its text hidden under it.

#### Scenario: A stage that can't go on yet

- **WHEN** the user opens the layers page and ticks no layer
- **THEN** the footer's main button is light bluish gray with muted text that reads at 4.5:1

#### Scenario: A download in progress

- **WHEN** the user presses "Descargar" in the "Formato" dialog and the PDF renders
- **THEN** the button shows only its spinner, without the label under it
