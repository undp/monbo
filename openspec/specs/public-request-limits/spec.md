# public-request-limits Specification

## Purpose
TBD - created by archiving change cap-public-request-bodies. Update Purpose after archive.
## Requirements
### Requirement: Public request bodies have a size cap

The API SHALL answer 413 to a POST body over its route's cap, before the route parses
it: at once when `Content-Length` is over the cap, and as soon as a body sent without
`Content-Length` goes over it while being read. The caps SHALL be:

- `POST /farms/parse`, `POST /layer_analysis/analyze`,
  `POST /layer_analysis/generate-image` and `POST /polygons_validation/validate`:
  **32 MB**, with the body
  `{"detail": "Body over <cap> bytes"}`;
- `POST /farms/import`: its 20 MB file limit plus 1 MB for the multipart envelope,
  with the same `file_too_large` issue (`maxMb`) the route answers for a file over
  20 MB;
- `POST /events`: 2 KB, as `usage-tracking` states.

A refused upload, validation or analysis SHALL still be recorded as a usage event with
the outcome `invalid_input`.

#### Scenario: An oversized farm list

- **WHEN** a client posts a body over 32 MB to `/layer_analysis/analyze`
- **THEN** the response is 413 and the body is not parsed

#### Scenario: An oversized image request

- **WHEN** a client posts a body over 32 MB to `/layer_analysis/generate-image`
- **THEN** the response is 413 and the route does not run

#### Scenario: An oversized body without Content-Length

- **WHEN** a client streams a body without `Content-Length` to `/farms/parse` and it
  goes over 32 MB
- **THEN** the response is 413

#### Scenario: An oversized import is refused early

- **WHEN** a client posts a multipart body whose `Content-Length` is over 21 MB to
  `/farms/import`
- **THEN** the response is 413 with the code `file_too_large` and `maxMb` 20, without
  the file being read

#### Scenario: An over-cap upload is still counted

- **WHEN** `/farms/parse` answers 413 to an oversized body
- **THEN** one `upload` usage event is recorded with the outcome `invalid_input`

#### Scenario: A normal request is unaffected

- **WHEN** a client posts a body under its route's cap
- **THEN** the route handles it as before

