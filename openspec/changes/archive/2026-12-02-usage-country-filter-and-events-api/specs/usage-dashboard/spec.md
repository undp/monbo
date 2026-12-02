## MODIFIED Requirements

### Requirement: Usage aggregates for any admin

`GET /admin/usage` SHALL require a valid admin session token, like every admin route. It SHALL return the figures for every country, whatever the session's country. It is the only admin route not limited to the session's country.

It SHALL take `from` and `to` as UTC dates (`YYYY-MM-DD`), both included:
- without them, it SHALL cover the 30 days ending today;
- a range where `from` is after `to`, or longer than 366 days, SHALL get 422.

It SHALL take an optional `country`: an ISO 3166-1 alpha-2 code in upper case, or `unknown` for the events without a country. With it, the totals, the weekly blocks and the country rows SHALL count only that country's events, and the country rows SHALL hold at most that country's row. Any other value SHALL get 422. A country without events in the range SHALL get figures of 0, not an error.

The response SHALL echo the filter as `country` (`null` without it), and SHALL list as `countries` every country with events in the range, `unknown` last, whatever the filter.

When `USAGE_DIR` isn't set, it SHALL answer 503 with a message saying usage metrics aren't configured.

#### Scenario: Any country sees all countries

- **WHEN** a CR admin requests the usage for a month in which CR and PE recorded events
- **THEN** the response has the totals of both countries and a row for each

#### Scenario: Default range

- **WHEN** an admin calls `GET /admin/usage` without parameters on 2026-11-09
- **THEN** the response covers 2026-10-11 to 2026-11-09

#### Scenario: Range too long

- **WHEN** an admin asks for 2025-01-01 to 2026-06-30
- **THEN** the response is 422

#### Scenario: Without a token

- **WHEN** a client calls `GET /admin/usage` without a token
- **THEN** the response is 401

#### Scenario: Not configured

- **WHEN** the API runs without `USAGE_DIR` and an admin opens the usage page
- **THEN** the API answers 503, and the page says usage metrics aren't configured on this server

#### Scenario: One country

- **WHEN** a range holds 1 analysis in CR and 2 in PE, and an admin asks for `country=PE`
- **THEN** `totals.analysis.ok` is 2, the weekly blocks count only PE's analyses, `byCountry` holds only PE, `country` is `PE` and `countries` is `["CR", "PE"]`

#### Scenario: A session in two countries, filtered

- **WHEN** one session has events in CR and in PE, and an admin asks for `country=CR`
- **THEN** `totals.sessions` is 1

#### Scenario: Events without a country

- **WHEN** a range holds events without a country and an admin asks for `country=unknown`
- **THEN** the figures count only those events, and `countries` ends with `unknown`

#### Scenario: Country without events

- **WHEN** an admin asks for `country=MX` and MX has no events in the range
- **THEN** the response is 200 with figures of 0, no country rows, and `countries` without `MX`

#### Scenario: Bad country

- **WHEN** an admin asks for `country=cr` or `country=../x`
- **THEN** the response is 422

## ADDED Requirements

### Requirement: Raw usage events as CSV

`GET /admin/usage/events` SHALL require a valid admin session token and SHALL return every country's events, whatever the session's country, like `GET /admin/usage`. It SHALL take the same `from`, `to` and `country`, with the same defaults, the same 422s and the same 503.

It SHALL answer `text/csv` (UTF-8) with a header row and one row per valid event whose UTC day is in the range and, with `country`, whose country matches (`unknown` matching the events without a country). The columns SHALL be, in this order: `at`, `type`, `outcome`, `source`, `session`, `country`, `module`, `farms`, `polygons`, `points`, `invalidFarms`, `maps`, `format`. `at` SHALL be the event's UTC time as `YYYY-MM-DDTHH:MM:SSZ`; a missing value SHALL be an empty cell. Rows SHALL be ordered by `at`. The export SHALL hold only what the events hold: never farm data, file names or IP addresses. Lines that aren't valid events SHALL be skipped, as in the aggregates. The response SHALL name the file `monbo-usage-events_<from>_<to>.csv`, with `_<country>` before `.csv` when filtered.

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
