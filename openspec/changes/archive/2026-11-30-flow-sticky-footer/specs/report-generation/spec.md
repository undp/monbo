## MODIFIED Requirements

### Requirement: The report is one page with its choices and its preview

`/report-generation` SHALL show "Etapa 3 de 3", a page head, a sidebar, a preview panel and a
footer bar:
- **"Polígonos":**
  - a search by ID or producer;
  - "Seleccionar todos";
  - one row per polygon of the analysis, with a checkbox, its ID and its producer.
- **"Capas del reporte":** the analysis's layers, grouped by category, in one column, each with
  a checkbox.
- **The preview panel:** the PDF, or the state that stands in for it. Its bottom edge SHALL NOT be
  hidden behind the footer bar.
- **The footer bar, "Acciones del reporte":** a white bar that stays at the bottom of the viewport
  while the page scrolls (sticky), like the upload pages' bar, with "Generar vista previa" and
  "Descargar" (with its text) at its right and, at its left, the reason "Generar vista previa" is
  off when it is. A large report's ZIP progress SHALL show over the page as before.

On a narrow screen the sidebar SHALL come before the preview panel, and the footer bar SHALL put
the reason above its two buttons. Only the layers of the current analysis SHALL be offered: a
layer that wasn't analysed has no results to report.

"Seleccionar todos" SHALL act on the polygons the search lists: with no search, all of them. It
SHALL show as ticked when every listed polygon is ticked, as indeterminate when only some are,
and as unticked when none is.

#### Scenario: The page's parts

- **WHEN** the user opens `/report-generation` with analysis results
- **THEN** the page shows "Etapa 3 de 3", the "Polígonos" and "Capas del reporte" sections, the
  preview panel, and a footer bar with "Generar vista previa" and "Descargar"

#### Scenario: The actions stay in view

- **WHEN** the report lists 500 polygons and the user scrolls the page to the middle of the list
- **THEN** "Generar vista previa" and "Descargar" are still on screen, in the footer bar

#### Scenario: Why the preview is off

- **WHEN** the user unticks every polygon
- **THEN** the footer bar says "Elige al menos un polígono." at its left, next to the disabled
  "Generar vista previa"

#### Scenario: Select all within a search

- **WHEN** every polygon is ticked, the user searches "P-01" and unticks "Seleccionar todos"
- **THEN** only the polygons the search lists are unticked, and the others stay ticked

#### Scenario: Only analysed layers

- **WHEN** the analysis ran with two of the country's five layers
- **THEN** "Capas del reporte" lists those two layers only
