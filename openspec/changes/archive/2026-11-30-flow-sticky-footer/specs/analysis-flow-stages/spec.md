## ADDED Requirements

### Requirement: A next-stage bar closes stages 1 and 2

The validation results page SHALL end with a green "Siguiente etapa" bar for "Análisis
territorial", and the analysis results page with one for "Reporte". The bar SHALL stay at the
bottom of the viewport while the page scrolls (sticky), across the viewport's width, on the
next-stage green. It SHALL show the next stage's name, "Siguiente etapa" and a "Continuar" button;
from the `md` breakpoint (900 px) up it SHALL also show the next stage's number and a one-line
description. The bar SHALL be one fixed height, and the results sections above it SHALL size
themselves with that height so their bottom edge is not hidden behind the bar.

"Continuar" SHALL go to the stage 2 layers page from stage 1, where the polygon subset and the
layers are chosen, and to `/report-generation` from stage 2, where the report's polygons and layers
are chosen. Neither opens a dialog. Stage 3 SHALL have no next-stage bar. The white bottom bars of
the upload pages and of the layers page SHALL keep their look.

#### Scenario: From validation to analysis

- **WHEN** the user is on the validation results and presses "Continuar" on the bar
- **THEN** the browser goes to `/territorial-analysis/layers`, with the polygon subset and the
  layer choice

#### Scenario: From analysis to report

- **WHEN** the user is on the analysis results and presses "Continuar" on the bar
- **THEN** the browser goes to `/report-generation`, and no dialog opens

#### Scenario: A long results table

- **WHEN** the validation results list 2,000 polygons and the user scrolls the page
- **THEN** the green bar with "Continuar" stays at the bottom of the viewport the whole time

#### Scenario: A phone

- **WHEN** the user opens the analysis results on a 390 px wide screen
- **THEN** the bar shows "Siguiente etapa", "Reporte" and "Continuar" on one row, without the
  stage number or the description

## REMOVED Requirements

### Requirement: A next-stage card closes stages 1 and 2

**Reason**: The design review of 2026-11-27 turned the card at the end of the page into a sticky
bar, so the next step stays on screen under long tables.

**Migration**: Replaced by "A next-stage bar closes stages 1 and 2", with the same destinations.
`NextStageCard` is replaced by `NextStageBar`.
