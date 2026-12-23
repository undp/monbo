## MODIFIED Requirements

### Requirement: The API records an event for each upload, validation and analysis

The API SHALL record exactly one event for every request to `POST /farms/parse` (`upload`), `POST /polygons_validation/validate` (`validation`) and `POST /layer_analysis/analyze` (`analysis`), whatever its result. The event's outcome SHALL be:
- `ok` when the status code is below 400;
- `invalid_input` from 400 to 499;
- `server_error` from 500 on, and when the request raises an unhandled exception.

That includes a 422 raised before the route runs.

On success, the event SHALL carry these counts:
- **`upload`:** `farms` (farms returned), `polygons` and `points` (farms of each polygon type), and `report`, the id of the report type the farms were validated for (the request's `report`, or `eudr` without one).
- **`validation`:** `farms` (farms validated) and `invalidFarms` (farms reported `NOT_VALID`).
- **`analysis`:** `farms` (farms analyzed) and `maps` (layers analyzed).

On an error, the counts SHALL be absent.

#### Scenario: Successful upload

- **WHEN** `/farms/parse` returns 120 farms, 112 polygons and 8 points
- **THEN** one `upload` event is recorded with outcome `ok`, `farms` 120, `polygons` 112 and `points` 8

#### Scenario: Rejected upload

- **WHEN** `/farms/parse` answers 400 because of an invalid country code in a row
- **THEN** one `upload` event is recorded with outcome `invalid_input` and no counts

#### Scenario: Body that fails request validation

- **WHEN** `/layer_analysis/analyze` answers 422 because the body is malformed
- **THEN** one `analysis` event is recorded with outcome `invalid_input`

#### Scenario: Server error

- **WHEN** `/polygons_validation/validate` raises an unhandled exception
- **THEN** one `validation` event is recorded with outcome `server_error`, and the client gets a 500

#### Scenario: The removed analysis route records nothing

- **WHEN** a client posts an analysis body to `/deforestation_analysis/analize`, which answers 404
- **THEN** no `analysis` event is recorded

#### Scenario: Upload for a report type

- **WHEN** an upload with `report=organico` succeeds for 3 farms
- **THEN** its event has `report` `organico`

#### Scenario: Refused upload

- **WHEN** an upload with `report=organico` is refused with `unknown_report`
- **THEN** its event is `invalid_input` and has no counts and no `report`

### Requirement: The browser reports report requests and downloads

The web SHALL send events to `POST /events`:
- **`report_requested`:** when the report page renders its preview on its own (once per visit, see `report-generation`, "The preview renders on entry"), or when the user presses "Actualizar vista previa", with `farms` set to the number of ticked farms. Nothing renders for an empty choice, so no event is sent for one.
- **`report_downloaded`, outcome `ok`:** after a report is saved. `format` SHALL be `pdf` for the complete report (one PDF) and `zip` for the separated or large report (one PDF per farm), and `farms` the number of farms in it. Saving the GeoJSON SHALL NOT send it.
- **`report_downloaded`, outcome `error`:** when a download fails with the error message shown to the user, with the same `format` and `farms`.

Every event SHALL carry the session ID and the selected country, and `report`, the id of the report type the loaded farms were parsed with, when the web knows it (`report-types`, "Results use the loaded farms' report"); otherwise it SHALL leave `report` out. The web SHALL NOT send an event when the user cancels a large report, leaves the page during a render, or is sent back to re-run the analysis because a layer changed. The web SHALL send events in the background with `keepalive`, SHALL ignore their failures, and SHALL NOT show them to the user.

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

#### Scenario: Download of another report type

- **WHEN** the farms were parsed with `organico` and the user downloads the complete report
- **THEN** the `report_downloaded` event has `format` `pdf` and `report` `organico`

### Requirement: Public events endpoint with a closed schema

`POST /events` SHALL be public. It SHALL have no authentication, no rate limit and no Origin check. It SHALL accept one event per request, with:
- `type`: `report_requested` or `report_downloaded`;
- `outcome`: `ok` or `error`;
- `session`: optional, a UUID;
- `country`: optional, two uppercase letters;
- `farms`: a non-negative integer, at most 100,000;
- `format`: `pdf` or `zip`, required for `report_downloaded` and absent otherwise;
- `report`: optional, a report id (`^[a-z][a-z0-9_]{0,49}$`).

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

#### Scenario: Malformed report id

- **WHEN** a client posts a `report_requested` event with `report` `Orgánico`
- **THEN** the endpoint answers 422 and records nothing

### Requirement: Events never carry farm data

An event SHALL contain only:
- the schema version;
- the server's UTC timestamp;
- the type, the outcome and the source (`server` or `browser`);
- the session ID, the country and the module;
- the counts, the format and the report type's id named in the requirements above.

It SHALL NOT contain farm IDs, producer names, coordinates, geometries, file names, request bodies, IP addresses or user agents.

#### Scenario: Analysis event content

- **WHEN** an analysis of farms with producer names and coordinates succeeds
- **THEN** its event has only the allowed fields, and none of the farms' values
