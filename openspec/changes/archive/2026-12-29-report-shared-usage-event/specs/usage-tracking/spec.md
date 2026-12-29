## MODIFIED Requirements

### Requirement: The browser reports report requests and downloads

The web SHALL send events to `POST /events`:
- **`report_requested`:** when the report page renders its preview on its own (once per visit, see `report-generation`, "The preview renders on entry"), or when the user presses "Actualizar vista previa", with `farms` set to the number of ticked farms. Nothing renders for an empty choice, so no event is sent for one.
- **`report_downloaded`, outcome `ok`:** after a report is saved. `format` SHALL be `pdf` for the complete report (one PDF) and `zip` for the separated or large report (one PDF per farm), and `farms` the number of farms in it. Saving the GeoJSON SHALL NOT send it.
- **`report_downloaded`, outcome `error`:** when a download fails with the error message shown to the user, with the same `format` and `farms`.
- **`report_shared`, outcome `ok`:** after the system share sheet accepts the report's PDF (see `report-generation`, "A touch screen can share the report's PDF"), with `farms` the number of farms in it and no `format`: only one PDF is ever shared.
- **`report_shared`, outcome `error`:** when sharing fails with the error message shown to the user, with the same `farms`. Closing the share sheet without choosing a target is not a failure and SHALL NOT send an event.

Every event SHALL carry the session ID and the selected country. The web SHALL NOT send an event when the user cancels a large report, closes the share sheet without sharing, leaves the page during a render, or is sent back to re-run the analysis because a layer changed. The web SHALL send events in the background with `keepalive`, SHALL ignore their failures, and SHALL NOT show them to the user.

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

#### Scenario: Shared PDF

- **WHEN** the user shares the complete report of 5 farms and the share sheet completes
- **THEN** a `report_shared` event with outcome `ok`, `farms` 5 and no `format` is sent, and no `report_downloaded` event

#### Scenario: Share sheet closed

- **WHEN** the user opens the share sheet for the report and closes it without choosing a target
- **THEN** no event is sent

#### Scenario: Share failed

- **WHEN** sharing the complete report of 5 farms fails with the error message shown to the user
- **THEN** a `report_shared` event with outcome `error` and `farms` 5 is sent

### Requirement: Public events endpoint with a closed schema

`POST /events` SHALL be public. It SHALL have no authentication, no rate limit and no Origin check. It SHALL accept one event per request, with:
- `type`: `report_requested`, `report_downloaded` or `report_shared`;
- `outcome`: `ok` or `error`;
- `session`: optional, a UUID;
- `country`: optional, two uppercase letters;
- `farms`: a non-negative integer, at most 100,000;
- `format`: `pdf` or `zip`, required for `report_downloaded` and absent otherwise (also on `report_shared`).

It SHALL reject:
- unknown types and extra fields, with 422;
- bodies over 2 KB, with 413, before parsing them.

It SHALL stamp the event with the server's UTC time, never a time sent by the client. It SHALL answer 204 with no body. It SHALL record the event with `source: "browser"`.

#### Scenario: Valid event

- **WHEN** a client posts `{"type":"report_downloaded","outcome":"ok","format":"zip","farms":12,"country":"PE"}`
- **THEN** the response is 204 and the event is recorded with the server's time and `source` `browser`

#### Scenario: Unknown event type

- **WHEN** a client posts `{"type":"page_view"}`
- **THEN** the response is 422 and nothing is recorded

#### Scenario: Oversized body

- **WHEN** a client posts a 10 KB body
- **THEN** the response is 413 and nothing is recorded

#### Scenario: Client time ignored

- **WHEN** a client posts an event with an `at` field
- **THEN** the response is 422 for the extra field

#### Scenario: Shared report

- **WHEN** a client posts `{"type":"report_shared","outcome":"ok","farms":5,"country":"PE"}`
- **THEN** the response is 204 and the event is recorded with `type` `report_shared`, `source` `browser` and no `format`

#### Scenario: Format on a shared report

- **WHEN** a client posts `{"type":"report_shared","outcome":"ok","farms":5,"format":"pdf"}`
- **THEN** the response is 422 and nothing is recorded
