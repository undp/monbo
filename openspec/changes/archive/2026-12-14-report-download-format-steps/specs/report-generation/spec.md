## MODIFIED Requirements

### Requirement: The download asks for the format

"Descargar reporte" SHALL be on whenever at least one polygon and one layer are ticked, with or
without a preview, and with a stale one, except while a large report's ZIP is being built: it SHALL
be off until that job ends or is cancelled. It SHALL always download the current choice. It SHALL
open a modal titled "Formato" that asks, in this order:

1. **The file type:** two radio cards, "PDF" and "GeoJSON", with "PDF" chosen each time the modal
   opens.
2. **Only when "PDF" is chosen, the PDF's options,** which depend on the report:
   - **several polygons, not large:** two radio cards, "Un PDF con todo" (one file with every
     polygon) and "Un PDF por polígono" (a `.zip`), with the first one chosen the first time;
   - **one polygon:** no choice, one card naming its PDF;
   - **a large report:** only the ZIP, with the reason (see "Large reports are a ZIP with one PDF
     per farm").
   With "GeoJSON" chosen, no PDF option SHALL show.

The modal SHALL have one action, "Descargar", which downloads the choice: the chosen PDF (for a
large report, it closes the modal and builds the ZIP farm by farm, with its progress), or the
GeoJSON of the ticked polygons, each with the finding and the result of every ticked layer, as the
stage 2 GeoJSON export writes them; after the GeoJSON the modal closes. Each group of radio cards
SHALL be a radio group operable with the keyboard, one Tab stop each.

#### Scenario: Several polygons

- **WHEN** 8 polygons are ticked and the user presses "Descargar reporte"
- **THEN** the "Formato" modal offers "PDF" (chosen) and "GeoJSON", then "Un PDF con todo" and
  "Un PDF por polígono", and one "Descargar" button

#### Scenario: GeoJSON hides the PDF options

- **WHEN** the user chooses "GeoJSON" in the modal
- **THEN** "Un PDF con todo" and "Un PDF por polígono" are no longer shown, and "Descargar" saves
  the GeoJSON and closes the modal, without rendering a PDF

#### Scenario: One polygon

- **WHEN** only one polygon is ticked and the user presses "Descargar reporte"
- **THEN** the modal offers "PDF" and "GeoJSON", and with "PDF" one card naming that polygon's PDF,
  with no split choice

#### Scenario: A large report

- **WHEN** the ticked polygons and layers make a large report and the user presses "Descargar reporte"
- **THEN** with "PDF" chosen the modal offers only the ZIP with one PDF per polygon and says why,
  and "Descargar" closes the modal and starts the ZIP with its progress

#### Scenario: Download without a preview

- **WHEN** the user presses "Descargar reporte" before the preview has rendered and downloads "Un PDF con todo"
- **THEN** the complete report of the current choice is rendered and saved

#### Scenario: Download with a stale preview

- **WHEN** the preview shows 5 polygons, the user unticks one and downloads the PDF
- **THEN** the downloaded PDF has 4 polygons

#### Scenario: GeoJSON of the choice

- **WHEN** 3 polygons and 1 layer are ticked, the user chooses "GeoJSON" and presses "Descargar"
- **THEN** a GeoJSON with those 3 polygons and that layer's finding and result is saved

#### Scenario: Keyboard

- **WHEN** the focus is on the "PDF" card and the user presses the down arrow
- **THEN** "GeoJSON" is chosen and focused, and the PDF options are hidden
