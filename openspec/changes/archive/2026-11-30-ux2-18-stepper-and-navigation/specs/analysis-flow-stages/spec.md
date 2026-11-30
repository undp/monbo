## MODIFIED Requirements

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

## ADDED Requirements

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

### Requirement: The stepper's texts sit on a solid veil

The stepper SHALL draw its stages on an opaque dark background, not on a translucent one over the
forest image, and SHALL NOT dim any of its texts with opacity. Every stage name and state line
SHALL have at least 4.5:1 contrast against that background.

#### Scenario: A locked stage 3

- **WHEN** the user is on stage 1 without analysis results
- **THEN** "Reporte" and "Con los resultados de la etapa 2" are drawn in solid colours with at
  least 4.5:1 contrast on the stepper's background

### Requirement: A stage page opens at its top

Opening a flow page, from the stepper, a footer button or the header, SHALL show the page from its
top, with the flow header and the stepper in view. Changing only the page's query (a tab, a
filter, the map view) SHALL NOT move the page.

#### Scenario: From the validation results to the layers

- **WHEN** the user has scrolled to the bottom of the validation results and opens the layers page
- **THEN** the layers page shows from its top, with the stepper in full

#### Scenario: Changing the validation tab

- **WHEN** the user switches from "Polígonos inconsistentes" to "Polígonos válidos"
- **THEN** the page doesn't scroll
