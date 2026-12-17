## MODIFIED Requirements

### Requirement: The browser reports report requests and downloads

The web SHALL send events to `POST /events`:
- **`report_requested`:** when the report page renders its preview on its own (once per visit, see `report-generation`, "The preview renders on entry"), or when the user presses "Actualizar vista previa", with `farms` set to the number of ticked farms. Nothing renders for an empty choice, so no event is sent for one.
- **`report_downloaded`, outcome `ok`:** after a report is saved. `format` SHALL be `pdf` for the complete report (one PDF) and `zip` for the separated or large report (one PDF per farm), and `farms` the number of farms in it. Saving the GeoJSON SHALL NOT send it.
- **`report_downloaded`, outcome `error`:** when a download fails with the error message shown to the user, with the same `format` and `farms`.

Every event SHALL carry the session ID and the selected country. The web SHALL NOT send an event when the user cancels a large report, leaves the page during a render, or is sent back to re-run the analysis because a layer changed. The web SHALL send events in the background with `keepalive`, SHALL ignore their failures, and SHALL NOT show them to the user.

#### Scenario: Generate the preview

- **WHEN** a user opens the report page with 5 farms and 2 layers ticked
- **THEN** one `report_requested` event with `farms` 5 is sent, and no other until the user presses "Actualizar vista previa"

#### Scenario: Opening the report page

- **WHEN** the user opens the report page with a choice that has a farm and a layer
- **THEN** the preview renders on its own and one `report_requested` event is sent, as in "Generate the preview"

#### Scenario: Opening the report page with nothing ticked

- **WHEN** the user opens the report page with no farm ticked
- **THEN** no `report_requested` event is sent until a farm and a layer are ticked

#### Scenario: Update the preview

- **WHEN** the preview is stale and the user presses "Actualizar vista previa" with 4 farms ticked
- **THEN** a `report_requested` event with `farms` 4 is sent

#### Scenario: One PDF

- **WHEN** the user downloads the complete report of 5 farms
- **THEN** a `report_downloaded` event with outcome `ok`, `format` `pdf` and `farms` 5 is sent

#### Scenario: Several PDFs

- **WHEN** the user downloads the separated reports of 5 farms as a ZIP
- **THEN** a `report_downloaded` event with outcome `ok`, `format` `zip` and `farms` 5 is sent

#### Scenario: GeoJSON

- **WHEN** the user saves the report's GeoJSON
- **THEN** no `report_downloaded` event is sent

#### Scenario: Cancelled large report

- **WHEN** the user cancels a large report's ZIP while it is being built
- **THEN** no `report_downloaded` event is sent

#### Scenario: Events endpoint down

- **WHEN** `POST /events` fails
- **THEN** the download completes and the user sees no error
