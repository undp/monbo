## ADDED Requirements

### Requirement: The preview renders on entry

The report page SHALL render the preview of the current choice on its own when the user opens
it, once per visit, without a button press. When the page opens with no polygon or no layer
ticked, it SHALL render nothing and show an empty state saying that the preview is generated on
its own once at least one polygon and one layer are ticked, and SHALL render the preview as soon
as they are. After that first preview, a change of choice SHALL NOT render it again on its own
(see "A changed choice leaves the preview stale").

While the preview renders, the panel SHALL show its progress: while the map images are fetched,
a progress bar with the images done out of the total ("Preparando los mapas: 12 de 40"), then an
indicator while the PDF is assembled; then the PDF, or the error with "Reintentar" (see "A
failed preview can be retried").

Leaving the page SHALL drop the preview. Coming back SHALL render it again, with the choice kept.

#### Scenario: Rendered on entry

- **WHEN** the user opens the report page with 5 polygons and 2 layers ticked
- **THEN** the preview of those 5 polygons and 2 layers is rendered and shown, without pressing any button

#### Scenario: Progress of the maps

- **WHEN** the preview's map images are being fetched and 12 of 40 are done
- **THEN** the panel shows a progress bar at 30% and "Preparando los mapas: 12 de 40"

#### Scenario: Nothing ticked on entry

- **WHEN** the user opens the report page with no polygon ticked
- **THEN** no report images are requested, the panel shows the empty state, and when the user ticks a polygon the preview renders

#### Scenario: Only once per visit

- **WHEN** the preview rendered on entry and the user unticks a layer
- **THEN** no new render starts, and the preview shows the stale notice

#### Scenario: Coming back

- **WHEN** the user leaves the report page and opens it again
- **THEN** the preview of the kept choice renders again on its own

## REMOVED Requirements

### Requirement: The preview is rendered on request

**Reason**: The 10 Dec 2026 design review (R1): the preview now renders on its own when the page opens.

**Migration**: See "The preview renders on entry". "Generar vista previa" is gone; "Actualizar vista previa" renders a stale preview again.

## MODIFIED Requirements

### Requirement: The report is one page with its choices and its preview

`/report-generation` SHALL show "Etapa 3 de 3", a page head, a sidebar, a preview panel and a
footer:
- **"Polígonos":**
  - a search by ID or producer;
  - "Seleccionar todos";
  - one row per polygon of the analysis, with a checkbox, its ID and its producer.
- **"Capas del reporte":** the analysis's layers, grouped by category, in one column, each with
  a checkbox.
- **The preview panel:** the PDF, or the state that stands in for it. Its bottom edge SHALL NOT be
  hidden behind the footer.
- **The footer, "Acciones del reporte":** the flow's step footer, fixed at the bottom of the
  viewport, with how many polygons and layers are ticked and, when a button is off, why, at its
  left; "Actualizar vista previa" and "Descargar reporte" at its right. "Descargar reporte" SHALL
  always be the filled button, in the rightmost place, whatever the state of the preview, and
  "Actualizar vista previa" SHALL always be the outlined one beside it. A large report's ZIP
  progress SHALL show over the page as before.

On a narrow screen the sidebar SHALL come before the preview panel, and the footer SHALL put
the counts and the reason above its two buttons. Only the layers of the current analysis SHALL be offered: a
layer that wasn't analysed has no results to report.

"Seleccionar todos" SHALL act on the polygons the search lists: with no search, all of them. It
SHALL show as ticked when every listed polygon is ticked, as indeterminate when only some are,
and as unticked when none is.

#### Scenario: The page's parts

- **WHEN** the user opens `/report-generation` with analysis results
- **THEN** the page shows "Etapa 3 de 3", the "Polígonos" and "Capas del reporte" sections, the
  preview panel, and a footer with "Actualizar vista previa" and "Descargar reporte"

#### Scenario: The actions stay in view

- **WHEN** the report lists 500 polygons and the user scrolls the page to the middle of the list
- **THEN** "Actualizar vista previa" and "Descargar reporte" are still on screen, in the footer

#### Scenario: Why the preview is off

- **WHEN** the user unticks every polygon
- **THEN** the footer says "Elige al menos un polígono." at its left, and "Actualizar vista
  previa" and "Descargar reporte" are off

#### Scenario: Select all within a search

- **WHEN** every polygon is ticked, the user searches "P-01" and unticks "Seleccionar todos"
- **THEN** only the polygons the search lists are unticked, and the others stay ticked

#### Scenario: Only analysed layers

- **WHEN** the analysis ran with two of the country's five layers
- **THEN** "Capas del reporte" lists those two layers only

#### Scenario: Download is the filled action once the preview is shown

- **WHEN** the preview of the current choice is shown
- **THEN** "Descargar reporte" is the filled button and "Actualizar vista previa" is outlined and
  off, with "La vista previa está al día." at the footer's left

#### Scenario: Download is always the filled action

- **WHEN** the preview of the current choice is rendering, is shown, or is stale
- **THEN** "Descargar reporte" is the filled button at the right, on, and "Actualizar vista
  previa" is the outlined one: off while the current choice renders, off with "La vista previa
  está al día." at the footer's left once it is shown, and on when it is stale

### Requirement: A changed choice leaves the preview stale

After a preview was shown, a change to the ticked polygons or layers SHALL NOT render it again on
its own. The panel SHALL keep the shown PDF with a notice that it doesn't match the current choice,
and an "Actualizar vista previa" button that renders the preview of the current choice, as the
footer's "Actualizar vista previa" does. Both SHALL be off while no polygon or no layer is ticked,
with the notice saying which is missing, and pressing either SHALL send the `report_requested`
usage event. Going back to the
choice of the shown preview SHALL remove the notice.

#### Scenario: A layer unticked after the preview

- **WHEN** the preview is shown and the user unticks a layer
- **THEN** the earlier PDF stays with the stale notice, and no new render starts

#### Scenario: Update the preview

- **WHEN** the preview is stale and the user presses "Actualizar vista previa"
- **THEN** the preview of the current choice is rendered, and the notice goes away

#### Scenario: Nothing ticked after the preview

- **WHEN** the preview is shown and the user unticks every polygon, or every layer
- **THEN** the notice's "Actualizar vista previa" is off, and the notice says that at least one
  polygon, or one layer, is needed

#### Scenario: Back to the previewed choice

- **WHEN** the user unticks a polygon after the preview and ticks it again
- **THEN** the notice goes away, and nothing renders again
