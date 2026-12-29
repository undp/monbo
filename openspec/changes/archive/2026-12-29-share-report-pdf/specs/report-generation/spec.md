## MODIFIED Requirements

### Requirement: The download asks for the format

"Descargar reporte" SHALL be on whenever at least one polygon and one layer are ticked, with or
without a preview, and with a stale one, except while a large report's ZIP is being built: it SHALL
be off until that job ends or is cancelled. It SHALL always download the current choice. It SHALL
open a modal titled "Formato" with one list of radio cards, one per file the user can download, and
no other question. The list depends on the report:

- **several polygons, not large:** "Un PDF con todo" (one file with every polygon), "Un PDF por
  polígono" (a `.zip`) and "GeoJSON". The PDF card chosen the last time SHALL be chosen each time
  the modal opens, "Un PDF con todo" the first time;
- **one polygon:** "Un PDF", which names that polygon, and "GeoJSON", with "Un PDF" chosen each time
  the modal opens;
- **a large report:** "Un PDF por polígono", with the reason it is the only PDF (see "Large reports
  are a ZIP with one PDF per farm"), and "GeoJSON", with the first one chosen each time the modal
  opens.

The modal SHALL have the action "Descargar", which downloads the chosen card: the PDF (for a large
report, it closes the modal and builds the ZIP farm by farm, with its progress), or the GeoJSON of
the ticked polygons, each with the finding and the result of every ticked layer, as the stage 2
GeoJSON export writes them; after the GeoJSON the modal closes. The cards SHALL be a single radio
group operable with the keyboard, with one Tab stop. On a touch screen, beside "Descargar", the modal SHALL also offer "Compartir" under the conditions of "A touch screen can share the report's PDF"; elsewhere "Descargar" SHALL be its only action.

#### Scenario: Several polygons

- **WHEN** 8 polygons are ticked and the user presses "Descargar reporte"
- **THEN** the "Formato" modal offers exactly "Un PDF con todo" (chosen), "Un PDF por polígono" and
  "GeoJSON", and one "Descargar" button

#### Scenario: GeoJSON

- **WHEN** the user chooses "GeoJSON" in the modal and presses "Descargar"
- **THEN** the GeoJSON is saved and the modal closes, without rendering a PDF

#### Scenario: One polygon

- **WHEN** only one polygon is ticked and the user presses "Descargar reporte"
- **THEN** the modal offers exactly "Un PDF" (chosen), which names that polygon, and "GeoJSON"

#### Scenario: A large report

- **WHEN** the ticked polygons and layers make a large report and the user presses "Descargar reporte"
- **THEN** the modal offers exactly "Un PDF por polígono" (chosen), which says why it is the only
  PDF, and "GeoJSON", and "Descargar" closes the modal and starts the ZIP with its progress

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

- **WHEN** the focus is on "Un PDF por polígono" and the user presses the down arrow
- **THEN** "GeoJSON" is chosen and focused

#### Scenario: Only "Descargar" on a computer

- **WHEN** 8 polygons are ticked on a screen with a mouse and the user opens the "Formato" modal
- **THEN** its only action is "Descargar"

## ADDED Requirements

### Requirement: A touch screen can share the report's PDF

On a touch screen (no hover and a coarse pointer, as `useTouchScreen` answers), while the "Formato" modal is open with "Un PDF con todo" or "Un PDF" chosen, the web SHALL prepare the complete report of the current choice (the pre-rendered one when it exists, see "The complete report is ready before the download click") as a file named `monbo-report.pdf` of type `application/pdf`, and SHALL show a secondary button "Compartir" ("Share") beside "Descargar" when the browser says it can share that file (`navigator.canShare({ files })`). While the file is being prepared the button SHALL read "Preparando…" ("Preparing…") and SHALL be disabled. The button SHALL NOT be shown on a screen with a mouse, for "Un PDF por polígono", for a large report, for "GeoJSON", in a browser without `navigator.share` or `navigator.canShare`, or when the browser says it can't share the file.

Pressing "Compartir" SHALL open the system share sheet with that file, within the same tap (the browser refuses a share that starts after an asynchronous wait). When the share completes, the modal SHALL close and a `report_shared` event SHALL be sent (see `usage-tracking`). Closing the share sheet without choosing a target SHALL leave the modal open, with no message and no event. Any other failure SHALL show "No se pudo compartir el reporte" ("The report couldn't be shared") and send a `report_shared` event with outcome `error`. If preparing the file fails, the button SHALL be hidden and "Descargar" SHALL keep working, rendering again and showing its own errors. A layer that changed after the analysis SHALL send the user back to re-run it, as the download does. Leaving the page while preparing SHALL show nothing.

The shared PDF is the same file "Descargar" saves; sharing sends it only to the target the user picks on the device. No API request SHALL carry the file or the justifications.

#### Scenario: Share on a phone

- **WHEN** 3 polygons are ticked on a phone, the user opens the "Formato" modal with "Un PDF con todo" chosen and the browser can share PDF files
- **THEN** "Compartir" appears beside "Descargar", and pressing it opens the share sheet with `monbo-report.pdf`

#### Scenario: Preparing

- **WHEN** the modal opens on a phone before the complete report has finished rendering
- **THEN** the button reads "Preparando…" and is disabled until the file is ready

#### Scenario: Not offered for a ZIP or a GeoJSON

- **WHEN** the user chooses "Un PDF por polígono" or "GeoJSON" on a phone
- **THEN** "Compartir" is not shown

#### Scenario: Not offered on a computer

- **WHEN** the modal is open on a screen with a mouse
- **THEN** "Compartir" is not shown, even if the browser supports sharing files

#### Scenario: Browser can't share the file

- **WHEN** the browser has `navigator.share` but `navigator.canShare` answers false for the PDF
- **THEN** "Compartir" is not shown

#### Scenario: Shared

- **WHEN** the user presses "Compartir" for 3 polygons and picks a target
- **THEN** the modal closes and a `report_shared` event with outcome `ok` and `farms` 3 is sent

#### Scenario: Share sheet closed

- **WHEN** the user presses "Compartir" and closes the share sheet without picking a target
- **THEN** the modal stays open, no message is shown and no event is sent

#### Scenario: Share failed

- **WHEN** the share sheet fails with an error other than a cancellation
- **THEN** "No se pudo compartir el reporte" is shown and a `report_shared` event with outcome `error` is sent
