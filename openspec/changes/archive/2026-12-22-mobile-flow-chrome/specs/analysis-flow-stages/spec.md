## MODIFIED Requirements

### Requirement: The stepper shows progress with a staggered entrance

The stepper SHALL show the three stages joined by two progress bars. A completed stage SHALL show
a check instead of its number, and a skipped stage a dashed outline. The stages SHALL appear one
after another, and the bars SHALL fill after them, with a CSS animation only: each stage's rise and
each bar's fill SHALL last 0.25 s, with delays from 0 to 0.12 s, so the whole entrance ends within
400 ms of its start. A stage's base style SHALL NOT hide it. Users who ask the system for reduced
motion SHALL get the final state without animation. Below 600 px wide the stages SHALL sit in one
row, the bars SHALL be hidden, only the current stage SHALL show its name, every other stage name
and every state line SHALL be visually hidden but kept in the accessible names, the layout SHALL be
decided by CSS alone, and the flow header SHALL fit the viewport's width.

#### Scenario: The entrance is short

- **WHEN** a stage page is painted
- **THEN** the three stages and both bars are in their final state 0.37 s later

#### Scenario: Reduced motion

- **WHEN** the browser reports `prefers-reduced-motion: reduce`
- **THEN** the stepper is shown in its final state with no entrance animation

#### Scenario: Phone width

- **WHEN** the viewport is 375 px wide on stage 1
- **THEN** the three stage dots are in one row, "Validación" is the only stage name shown, the
  stepper is at most 72 px tall, and the flow header and the stepper add no horizontal scroll

#### Scenario: Phone keeps the names for assistive technology

- **WHEN** the viewport is 375 px wide on stage 2 with stage 1 done
- **THEN** the button for stage 1 is still named "Validación" with its state "Completada", although
  only "Análisis territorial" is shown

### Requirement: Every flow page ends with one step footer

The flow's pages SHALL move forward through one shared footer, fixed to the bottom of the viewport.
The footer SHALL show the page's counts at its left and its actions at its right: at most one
"back" link, and exactly one filled blue button, named with a verb and an object (never
"Continuar"). Only the report page MAY add a second, outlined, button. When the filled button is
off, the footer SHALL say why next to the counts, and the button SHALL point at that text as its
description. The page SHALL leave room under its content at least as tall as the footer, so its
last row can always be scrolled above the footer. Below 600 px wide the footer SHALL be two rows:
the first SHALL show the reason when the filled button is off and the counts otherwise, never
both; the second SHALL hold the actions on one line, and no action label SHALL wrap. An action MAY
define a short label, which SHALL replace its label below 600 px.

#### Scenario: The button is off

- **WHEN** a flow page's footer has its button off with the reason "Elige al menos una capa."
- **THEN** the footer shows "Elige al menos una capa." at its left, and the button's accessible
  description is that text

#### Scenario: The end of a long page

- **WHEN** a flow page with a footer is scrolled to its end
- **THEN** its last row is fully visible above the footer

#### Scenario: One filled button

- **WHEN** any flow page shows its footer
- **THEN** the footer has exactly one contained (filled) button

#### Scenario: Phone with the button off

- **WHEN** the upload page is opened at 375 px with an empty list
- **THEN** the footer shows "Sube o dibuja al menos una parcela." and not the counters, and below
  it the "Validar polígonos" button

#### Scenario: Phone with the button on

- **WHEN** the results page is opened at 375 px with results
- **THEN** the footer shows the counters and not a reason, and below them "Cambiar capas" and
  "Ir al reporte" on one line

#### Scenario: Short label on a phone

- **WHEN** the report page is opened at 375 px
- **THEN** the outlined button reads "Actualizar" and the filled one "Descargar reporte", each on
  one line; at 1440 px the outlined button reads "Actualizar vista previa"
