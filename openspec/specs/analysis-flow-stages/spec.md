# analysis-flow-stages Specification

## Purpose
TBD - created by archiving change progressive-flow-stages. Update Purpose after archive.
## Requirements
### Requirement: The flow is three stages with their own pages

The analysis flow SHALL be presented as three stages, in this order:
1. "Validación" (Validation): `/polygons-validation` and `/polygons-validation/upload-data`;
2. "Análisis territorial" (Territorial analysis): `/territorial-analysis/upload-data` (the
   polygons), `/territorial-analysis/layers` (the layers and the polygon subset) and
   `/territorial-analysis` (the results);
3. "Reporte" (Report): `/report-generation`, where the report's polygons and layers are chosen,
   previewed and downloaded. `/report-generation/preview` SHALL redirect to
   `/report-generation`.

The current stage SHALL be read from the route, with or without its locale prefix. A page
outside these routes SHALL have no current stage and SHALL NOT show the flow header.

#### Scenario: Stage of an upload page

- **WHEN** the user is on `/es/territorial-analysis/upload-data`
- **THEN** the current stage is stage 2

#### Scenario: Stage of the layers page

- **WHEN** the user is on `/territorial-analysis/layers`
- **THEN** the current stage is stage 2

#### Scenario: Stage of the report page

- **WHEN** the user is on `/report-generation`
- **THEN** the current stage is stage 3

#### Scenario: The old preview route

- **WHEN** the user opens `/report-generation/preview`
- **THEN** the browser is sent to `/report-generation`

#### Scenario: Pages outside the flow

- **WHEN** the user is on the landing page, `/documentation` or an `/admin` page
- **THEN** no flow header is shown

### Requirement: Flow header on every stage page

Every stage page SHALL show, below the application header, a flow header with a forest
background that holds:
- the note "Gratis · tus polígonos no se guardan en nuestros servidores", in a solid colour;
- the stage stepper.

The flow header SHALL NOT name the country nor offer to change it: the application header's
country selector does both. The background image SHALL be served by the web app itself, without
requests to third parties. The header's and the stepper's titles SHALL use the application's
heading font when it is defined (`--font-heading`) and the body font otherwise.

#### Scenario: Header on the validation page

- **WHEN** the selected country is CO, the language is Spanish and the user opens
  `/polygons-validation/upload-data`
- **THEN** the flow header shows the free-use note and the stepper, and neither "Análisis en
  Colombia" nor "Cambiar país"

#### Scenario: Changing the country

- **WHEN** the user wants another country while on a stage page
- **THEN** the application header's country selector offers it, with the usual confirmation

### Requirement: Each stage's state is derived from the flow in the browser

Each stage in the stepper SHALL show exactly one state, computed only from the current stage,
whether polygon validation results exist and whether analysis results exist in the browser's
flow state. No new state SHALL be stored, on the server or in the browser, to compute it.

- Stage 1: "Estás aquí" on stage 1; otherwise "Completada" when validation results exist;
  otherwise "Sin realizar · recomendado".
- Stage 2: "Estás aquí" on stage 2; otherwise "Completada" when analysis results exist;
  otherwise "Puedes ir directo" before stage 2, and "Sin realizar · recomendado" after it.
- Stage 3: "Estás aquí" on stage 3; otherwise "Disponible" when analysis results exist;
  otherwise "Con los resultados de la etapa 2".

A stage SHALL read "Disponible" or "Puedes ir directo" only when pressing it opens it.
Results that were invalidated because a layer changed SHALL NOT count as analysis results.

#### Scenario: Normal entry

- **WHEN** the user opens stage 1 with nothing loaded
- **THEN** stage 1 is "Estás aquí", stage 2 is "Puedes ir directo" and stage 3 is "Con los
  resultados de la etapa 2"

#### Scenario: Validation finished

- **WHEN** the polygons were validated and the user is on stage 2 without analysis results
- **THEN** stage 1 is "Completada", stage 2 is "Estás aquí" and stage 3 is "Con los resultados de
  la etapa 2"

#### Scenario: Direct entry to stage 2

- **WHEN** the user opens stage 2 without having validated any polygon
- **THEN** stage 1 is "Sin realizar · recomendado" and stage 2 is "Estás aquí"

#### Scenario: Analysis finished

- **WHEN** analysis results exist and the user is on stage 2
- **THEN** stage 3 is "Disponible"

#### Scenario: Back to stage 1 after the analysis

- **WHEN** validation and analysis results exist and the user is on stage 1
- **THEN** stage 1 is "Estás aquí", stage 2 is "Completada" and stage 3 is "Disponible"

#### Scenario: Outdated analysis

- **WHEN** a layer changed and the analysis results were invalidated
- **THEN** stage 2 is not "Completada" and stage 3 is "Con los resultados de la etapa 2"

### Requirement: Stage 2 is never blocked and stage 3 needs results

Stages 1 and 2 SHALL always be pressable from another stage. Stage 3 SHALL be pressable only when
analysis results exist; without them it SHALL NOT be a control and SHALL say "Con los resultados de
la etapa 2". The current stage SHALL NOT be a control: it opens no dialog and goes nowhere. Pressing
another stage SHALL go to:
- stage 1: `/polygons-validation` when validation results exist, `/polygons-validation/upload-data`
  otherwise;
- stage 2: `/territorial-analysis` when analysis results exist; otherwise
  `/territorial-analysis/layers` when farms are loaded, where the polygon subset and the layers are
  chosen; otherwise `/territorial-analysis/upload-data`, where the polygons are uploaded;
- stage 3: `/report-generation`, where the report's polygons and layers are chosen. No dialog
  opens on the way.

No dialog stands between stage 1 and stage 2 (D5): the layers page is the step that chooses what
the analysis covers, and it starts no analysis until the user asks, so no analysis runs with a
polygon subset the user didn't choose. For the same reason no dialog stands between stage 2 and
stage 3: the report page is the step that chooses what the report covers, and it renders nothing
until the user asks.

Confirming a changed upload list on stage 2 ("Elegir capas") SHALL drop the validation results of
the farms loaded before: they don't describe the new farms. Stage 1 then shows "Sin realizar ·
recomendado", and no new farm is hidden as invalid. Confirming the list unchanged SHALL keep them.

The current stage SHALL be marked as the current step for assistive technologies.

#### Scenario: Stage 3 without results

- **WHEN** no analysis results exist
- **THEN** stage 3 can't be pressed or focused as a control

#### Scenario: Direct to stage 2 from stage 1

- **WHEN** the user is on stage 1 with nothing loaded and presses stage 2
- **THEN** the browser goes to `/territorial-analysis/upload-data`

#### Scenario: Stage 2 after a validation

- **WHEN** the polygons were validated, no analysis exists, and the user presses stage 2
- **THEN** the browser goes to `/territorial-analysis/layers`, which shows the polygon subset and
  the layers, and no analysis starts

#### Scenario: New farms on stage 2 after a validation

- **WHEN** the polygons of one file were validated, and on the stage 2 upload page the user adds
  another file to the list and presses "Elegir capas"
- **THEN** the earlier validation results are dropped and stage 1 shows "Sin realizar · recomendado"

#### Scenario: The list confirmed unchanged

- **WHEN** the polygons were validated, the user opens the stage 2 upload page and presses
  "Elegir capas" without changing the list
- **THEN** the validation results are kept and stage 1 still shows "Completada"

#### Scenario: Stage 2 pressed on stage 2

- **WHEN** the user is on `/territorial-analysis/layers` after a validation, before an analysis,
  for example while the analysis runs or after it failed
- **THEN** stage 2 is marked as the current step, is not a control, and nothing happens

#### Scenario: Stage 3 pressed on the report

- **WHEN** the user is on `/report-generation` with no polygon ticked
- **THEN** stage 3 is marked as the current step, is not a control, and no dialog opens

#### Scenario: Stage 3 from the stepper

- **WHEN** analysis results exist, the report page was never opened, and the user presses stage 3
- **THEN** the browser goes to `/report-generation` and no dialog opens

#### Scenario: Report choices of an earlier analysis

- **WHEN** the report's layers were chosen, the analysis was run again with other layers, and the
  user presses stage 3
- **THEN** the browser goes to `/report-generation`, which starts again with every polygon and
  every layer of the new analysis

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

### Requirement: The application header has no stage buttons

The application header SHALL NOT show buttons for the validation, analysis and report modules:
the stepper is the only way to move between stages. Nothing in the header SHALL block a stage.

#### Scenario: Header on a stage page

- **WHEN** the user is on `/polygons-validation` with validation results
- **THEN** the application header shows no "Validación", "Análisis de deforestación" or "Reporte"
  button, and the stepper shows the three stages

### Requirement: Stage pages name their stage

Each stage page SHALL show "Etapa N de 3" above its title.

#### Scenario: Stage 2 upload page

- **WHEN** the user opens `/territorial-analysis/upload-data`
- **THEN** "Etapa 2 de 3" is shown above the page title

#### Scenario: Stage 2 layers page

- **WHEN** the user opens `/territorial-analysis/layers`
- **THEN** "Etapa 2 de 3" is shown above the page title

### Requirement: Flow texts are translated

Every text of the flow header, the stepper and the next-stage cards SHALL come from the `flow`
namespace, with every key in `es` and `en`.

#### Scenario: English

- **WHEN** the language is English
- **THEN** the stepper reads "Validation", "Territorial analysis" and "Report", with their states in
  English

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

### Requirement: The progress bars fill only with finished stages

Each of the stepper's two bars SHALL be empty until the stage before it is done or the user is
past it, and full after that. A bar SHALL NOT be partly filled while the user is on the stage
before it.

#### Scenario: On stage 1 with nothing done

- **WHEN** the user opens stage 1 with nothing loaded
- **THEN** both bars are empty

#### Scenario: Validation finished, still on stage 1

- **WHEN** the polygons were validated and the user is still on stage 1
- **THEN** the first bar is full and the second is empty

#### Scenario: On stage 2 before the analysis

- **WHEN** the user is on stage 2 without analysis results
- **THEN** the first bar is full and the second is empty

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

### Requirement: The stepper is a glass panel over the forest image

The stepper SHALL draw its stages on a translucent white panel (`rgba(255, 255, 255, 0.08)`) with
a background blur over the flow header's forest image and a hairline translucent border. A locked
stage's name SHALL be dimmed, and every stage's state line SHALL be drawn lighter than its name.

#### Scenario: A locked stage 3

- **WHEN** the user is on stage 1 without analysis results
- **THEN** the stepper is the translucent blurred panel, "Reporte" is dimmed and "Con los
  resultados de la etapa 2" is drawn lighter than the stage names

### Requirement: The flow header comes from the server

Every flow stage page SHALL render its flow header, with the stepper, on the server: the HTML the
server sends SHALL hold the stepper's three stages, without waiting for `GET /config` or for the
browser to read the selected country. Only the page's body SHALL wait for both. Without a selected
country, the page SHALL still send the user to the start page once the browser has read that there
is none.

#### Scenario: The stepper is in the HTML

- **WHEN** the server's HTML for `/polygons-validation/upload-data` is fetched without running
  scripts
- **THEN** it contains the stepper "Etapas del análisis" with "Validación", "Análisis territorial"
  and "Reporte"

#### Scenario: No country selected

- **WHEN** a user with no selected country opens `/territorial-analysis/layers`
- **THEN** the flow header shows, the page's body doesn't, and the browser goes to the start page

