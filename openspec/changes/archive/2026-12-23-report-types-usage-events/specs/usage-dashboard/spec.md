## MODIFIED Requirements

### Requirement: Raw usage events as CSV

`GET /admin/usage/events` SHALL require a valid admin session token and SHALL return every country's events, whatever the session's country, like `GET /admin/usage`. It SHALL take the same `from`, `to` and `country`, with the same defaults, the same 422s and the same 503.

It SHALL answer `text/csv` (UTF-8) with a header row and one row per valid event whose UTC day is in the range and, with `country`, whose country matches (`unknown` matching the events without a country). The columns SHALL be, in this order: `at`, `type`, `outcome`, `source`, `session`, `country`, `module`, `farms`, `polygons`, `points`, `invalidFarms`, `maps`, `format`, `report`. `at` SHALL be the event's UTC time as `YYYY-MM-DDTHH:MM:SSZ`; a missing value SHALL be an empty cell. Rows SHALL be ordered by `at`. The export SHALL hold only what the events hold: never farm data, file names or IP addresses. Lines that aren't valid events SHALL be skipped, as in the aggregates. The response SHALL name the file `monbo-usage-events_<from>_<to>.csv`, with `_<country>` before `.csv` when filtered.

The export SHALL read the event files, never the rollups: a month whose event files were deleted SHALL have no rows.

#### Scenario: Export a month

- **WHEN** an admin asks for 2026-11-01 to 2026-11-30 and November holds 3 events
- **THEN** the response is a CSV with the header row and 3 rows, ordered by time

#### Scenario: Filtered by country

- **WHEN** an admin asks for `country=CR` over a range with CR and PE events
- **THEN** only the CR events are rows, and the file name ends in `_CR.csv`

#### Scenario: Empty range

- **WHEN** the range holds no events
- **THEN** the response is 200 with the header row alone

#### Scenario: Torn line

- **WHEN** an event file ends with half a line
- **THEN** that line is not a row and the other events are

#### Scenario: Without a token

- **WHEN** a client calls `GET /admin/usage/events` without a token
- **THEN** the response is 401

#### Scenario: Report type column

- **WHEN** an admin exports a month with an upload event for `organico` and an older event without a report
- **THEN** the last column is `report`, with `organico` on the first row and an empty cell on the other
