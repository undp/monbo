# Usage Dashboard

## Purpose

Define `GET /admin/usage` and its aggregates (sessions, uploads, analyses, reports, and the
successes and errors of each step, overall, by country and by week), the monthly rollups
that keep it fast, and the admin usage page that shows them to any logged-in admin.
## Requirements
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

### Requirement: What the aggregates count

The response SHALL hold one block for the overall totals, one block for each country with events in the range, and one block for each ISO week (Monday to Sunday, UTC) that overlaps the range. Each block SHALL have:
- **`upload`:**
  - `ok`, and `errors` split into `invalid_input` and `server_error`;
  - `sessions`: distinct sessions with at least one `ok` upload;
  - the sums of `farms`, `polygons` and `points` over `ok` uploads;
  - `avgFarmsPerUpload`: `farms` ÷ `ok`, or `null` when there is no `ok` upload.
- **`validation`:** `ok`, `errors` as above, `sessions`, and the sums of `farms` and `invalidFarms`.
- **`analysis`:** `ok`, `errors` as above, `sessions`, and the sum of `farms`.
- **`reports`:**
  - `requested`, and `requestedSessions`;
  - `downloaded` split into `pdf` and `zip`;
  - `downloadErrors`;
  - `farmsDownloaded`;
  - `shared`: `report_shared` events with outcome `ok`, and `shareErrors`: those with outcome `error`. A shared report SHALL NOT count in `downloaded`, `downloadErrors` or `farmsDownloaded`.
- **`sessions`:** distinct sessions with any event.

Session counts SHALL count distinct non-null session IDs. Events without a session SHALL count in every other figure. Events without a country SHALL count in the totals and in a country row with code `unknown`. Lines that aren't valid events SHALL be skipped. The response SHALL list the event sources: `reports` comes from the browser, everything else from the server.

#### Scenario: Average farms per upload

- **WHEN** a range holds `ok` uploads of 10, 20 and 60 farms and one `invalid_input` upload
- **THEN** `upload.ok` is 3, `upload.errors.invalid_input` is 1, `upload.farms` is 90 and `avgFarmsPerUpload` is 30

#### Scenario: Sessions are distinct

- **WHEN** one session runs three analyses and another runs one
- **THEN** `analysis.ok` is 4 and `analysis.sessions` is 2

#### Scenario: PDF versus ZIP

- **WHEN** a range holds 3 `report_downloaded` events with `format` `pdf` and 2 with `zip`, all `ok`
- **THEN** `reports.downloaded.pdf` is 3 and `reports.downloaded.zip` is 2

#### Scenario: Torn line

- **WHEN** an event file ends with half a line
- **THEN** that line is skipped and the other events are counted

#### Scenario: Events from an old client

- **WHEN** a range holds `upload` events without session or country
- **THEN** they count in `upload.ok` and in the `unknown` country row, but not in any `sessions` count

#### Scenario: Shared reports

- **WHEN** a range holds 2 `report_downloaded` events with `format` `pdf`, 3 `report_shared` events with outcome `ok` and 1 with outcome `error`
- **THEN** `reports.downloaded.pdf` is 2, `reports.downloadErrors` is 0, `reports.shared` is 3 and `reports.shareErrors` is 1

#### Scenario: A month summarized before shares existed

- **WHEN** a closed month's rollup was written without share counters
- **THEN** it is read as it is, with `reports.shared` and `reports.shareErrors` at 0 for that month

### Requirement: Closed months are summarized once

`GET /admin/usage` SHALL read a month before the current UTC month from its rollup, `<USAGE_DIR>/rollups/<YYYY-MM>.json`, and the current month from its event files. The rollup SHALL hold, for each UTC day and country of the month, the counters of every figure and the session IDs seen, with the steps each one took. It SHALL hold nothing an event may not carry.

When a request needs a closed month, the API SHALL build that month's rollup from its event files if it is missing, doesn't parse, has a version other than the code's, or if the month's event files changed since it was built: a file added or removed, or with another size or modification time. It SHALL write the rollup to a temporary file and rename it into place. A failure to write a rollup SHALL be logged, and the request SHALL answer from the event files.

The response SHALL be the same whether a month comes from its rollup or from its event files. The event reader SHALL read only `*.jsonl` files in folders named `YYYY-MM`.

#### Scenario: First request for a closed month

- **WHEN** an admin asks for October 2026 on 2026-11-09, and October has no rollup
- **THEN** the API builds `rollups/2026-10.json` from October's event files and answers from it

#### Scenario: Later request

- **WHEN** another admin asks for October 2026 after its rollup was built, and no October event file changed
- **THEN** the API answers from the rollup without reading October's event files

#### Scenario: Late event

- **WHEN** an event file of October 2026 is modified after October's rollup was built
- **THEN** the next request that needs October rebuilds its rollup

#### Scenario: Figures change

- **WHEN** a release changes the rollup version
- **THEN** each closed month's rollup is rebuilt the first time a request needs it

#### Scenario: Same answer either way

- **WHEN** an admin asks for the same range with and without the `rollups` folder
- **THEN** both responses are equal

#### Scenario: Rollup folder is not a month

- **WHEN** `USAGE_DIR` holds `2026-10/`, `2026-11/` and `rollups/`
- **THEN** the reader reads events only from `2026-10/` and `2026-11/`

### Requirement: Admin usage page

The frontend SHALL provide `/[locale]/admin/usage`, behind the admin login like the other admin pages. Its title SHALL be "App usage" ("Uso de la aplicación"), under the "Admin" eyebrow alone, without the session's country: the page covers every country. It SHALL show:
- **a date range,** with presets "Last 30 days", "Last 90 days" and "This year", and custom dates;
- **a country selector,** "All countries" ("Todos los países") by default, then each country the API lists in `countries` by name (`unknown` as "Unknown country"). Picking a country SHALL reload the figures for that country alone. When the range changes, the selected country SHALL stay selected, even if it no longer has events;
- **a "Download events (CSV)" button** ("Descargar eventos (CSV)") that downloads the raw events of the range and the selected country from `GET /admin/usage/events`, as `monbo-usage-events_<from>_<to>.csv` (with `_<country>` before `.csv` when a country is selected). It SHALL be disabled while the range is invalid or usage metrics aren't configured, and while a download is running. A failed download SHALL show an error on the page and leave the figures as they were;
- **tiles with the totals,** each with an icon and its weekly trend as a sparkline:
  - sessions;
  - farm uploads, and the average farms per upload;
  - deforestation analyses, and the sessions that analyzed;
  - reports requested, and the sessions that requested them;
  - reports downloaded, as one PDF and as a ZIP, and the reports shared ("compartidos") in the same detail line;
- **with "All countries" selected, a donut chart per metric with each country's percentage:** sessions, uploads, analyses and reports downloaded. A country SHALL keep the same color in every donut, with one shared legend. Past five named countries, the rest and the unknown country SHALL fold into "Other". Each percentage SHALL be of the metric's sum over the country rows: a session with events in several countries counts in each, and the page SHALL say so. Each donut SHALL also list its countries with their count and percentage as text;
- **a usage funnel:** sessions, sessions that uploaded, that analyzed and that requested a report, each with its percentage of all sessions;
- **successes and errors by step,** stacked: successful, invalid input and failed, for upload, validation, analysis and report download;
- **a weekly line chart** of sessions, analyses and reports downloaded, with what each of the three counts as visible text beside it, also when the range has no events: a session is a browser tab that used Monbo that week; an analysis is a territorial analysis that finished, and one session can run several, so there can be more analyses than sessions; a report downloaded is each download, as one PDF or as a ZIP;
- **with "All countries" selected, a table with one row per country:** the country's name (`unknown` shown as "Unknown country"), and its uploads, average farms per upload, validations, analyses, reports requested and reports downloaded, with successes and errors side by side.

The page SHALL say the figures count browser sessions, not people. Report figures SHALL be labelled "Reported by the browser"; upload, validation and analysis figures "Recorded by the server". All text SHALL be in `en` and `es`, with numbers and percentages formatted for the UI language.

With a country selected, the page SHALL hide the donuts and the country table; the tiles, the funnel, the outcomes and the weekly chart SHALL show that country's figures.

#### Scenario: Open the usage page

- **WHEN** a PE admin opens the usage page
- **THEN** the page is titled "App usage" under the "Admin" eyebrow, without "Peru", and shows the last 30 days: the totals of every country, the donuts, the funnel, the outcomes, the weekly chart and a row for each country with events

#### Scenario: Country shares

- **WHEN** CR has 3 uploads and PE has 1 in the range
- **THEN** the uploads donut shows CR at 75 % and PE at 25 %, in the same colors as in the other donuts

#### Scenario: A session in two countries

- **WHEN** the range holds one session, with events in CR and in PE
- **THEN** the sessions tile shows 1, and the sessions donut shows CR and PE with 1 session each, at 50 %

#### Scenario: Change the range

- **WHEN** the admin picks "This year"
- **THEN** the tiles, the charts and the table show the figures from January 1 to today

#### Scenario: No events

- **WHEN** the range holds no events
- **THEN** the tiles show 0, the average shows "—", the donuts say there is no data, and the table says there is no usage in the range

#### Scenario: Labels

- **WHEN** the admin looks at the reports downloaded
- **THEN** they are labelled "Reported by the browser", and the uploads "Recorded by the server"

#### Scenario: More analyses than sessions

- **WHEN** a week has 3 sessions and 5 analyses and the admin looks at the weekly chart
- **THEN** the text beside it defines sessions, analyses and reports downloaded, and says that one session can run several analyses

#### Scenario: Pick a country

- **WHEN** the admin picks "Peru" in the country selector
- **THEN** the page asks the API for `country=PE`, the tiles and the charts show Peru's figures, and the donuts and the country table are hidden

#### Scenario: Back to all countries

- **WHEN** the admin picks "All countries" again
- **THEN** the page asks the API without `country`, and the donuts and the table come back

#### Scenario: Country kept across ranges

- **WHEN** the admin has "Peru" selected and picks "Last 90 days"
- **THEN** the page asks for the last 90 days with `country=PE`

#### Scenario: Download the events

- **WHEN** the admin, with "Peru" and 2026-11-01 to 2026-11-30 selected, clicks "Download events (CSV)"
- **THEN** the browser saves `monbo-usage-events_2026-11-01_2026-11-30_PE.csv` with the API's CSV

#### Scenario: Download fails

- **WHEN** the events download answers an error
- **THEN** the page says the events couldn't be downloaded, and the button is enabled again

#### Scenario: Shared reports in the tile

- **WHEN** the range holds 3 PDF downloads, 2 ZIP downloads and 4 shared reports, and the admin looks at the "Reportes descargados" tile in Spanish
- **THEN** the tile shows 5 and its detail reads "3 en un PDF · 2 en un ZIP · 4 compartidos"; the donuts, the outcomes and the weekly chart do not count the shares

### Requirement: Raw usage events as CSV

`GET /admin/usage/events` SHALL require a valid admin session token and SHALL return every country's events, whatever the session's country, like `GET /admin/usage`. It SHALL take the same `from`, `to` and `country`, with the same defaults, the same 422s and the same 503.

It SHALL answer `text/csv` (UTF-8) with a header row and one row per valid event whose UTC day is in the range and, with `country`, whose country matches (`unknown` matching the events without a country). The columns SHALL be, in this order: `at`, `type`, `outcome`, `source`, `session`, `country`, `module`, `farms`, `polygons`, `points`, `invalidFarms`, `maps`, `format`, `report`. `at` SHALL be the event's UTC time as `YYYY-MM-DDTHH:MM:SSZ`; a missing value SHALL be an empty cell, so an empty `report` cell means the built-in EUDR report (events record `report` only for the other reports). Rows SHALL be ordered by `at`. The export SHALL hold only what the events hold: never farm data, file names or IP addresses. Lines that aren't valid events SHALL be skipped, as in the aggregates. The response SHALL name the file `monbo-usage-events_<from>_<to>.csv`, with `_<country>` before `.csv` when filtered.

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

### Requirement: Usage PDF report

The usage page SHALL offer a "Download report (PDF)" button ("Descargar informe (PDF)") that builds, in the browser, a PDF of the figures on screen: the same range and the same country selection, in the UI language. It SHALL be enabled only while the figures of the current range and country are loaded, and SHALL be disabled while the PDF is being built. Building it SHALL NOT call the API again and SHALL NOT record a usage event. A failure SHALL show an error on the page.

The PDF SHALL hold, in A4 portrait:
- a header with the Monbo logo, the title "Monbo usage" ("Uso de Monbo"), the selected country's name or "All countries", the range's first and last day, and the date it was generated;
- the totals of the page's tiles: sessions; farm uploads and the average farms per upload; analyses and the sessions that analyzed; reports requested and the sessions that requested them; reports downloaded, as one PDF and as a ZIP, with the reports shared;
- the usage funnel as horizontal bars, each with its count and its percentage of all sessions;
- the successes and errors by step as a table (successful, invalid input, failed) with a stacked bar per step;
- the sessions per week as a bar chart, and a table of sessions, analyses and reports downloaded per week;
- with "All countries" selected, the country table of the page (uploads, average farms per upload, validations, analyses, reports requested, reports downloaded) with each country's share of sessions; with a country selected, no country table;
- the notes that the figures count browser sessions, not people; that a session in several countries counts in each country; and which figures the server records and which the browser reports.

Numbers, percentages and dates SHALL be formatted for the UI language; an average without uploads SHALL be "—". The file SHALL be named `monbo-usage_<from>_<to>.pdf`, with `_<country>` before `.pdf` when a country is selected.

#### Scenario: Download the report for all countries

- **WHEN** the admin, with "All countries" and 2026-11-01 to 2026-11-30 loaded, clicks "Download report (PDF)"
- **THEN** the browser saves `monbo-usage_2026-11-01_2026-11-30.pdf` with the header, the totals, the charts, the weekly table and a row per country

#### Scenario: Report for one country

- **WHEN** the admin has "Peru" selected and downloads the report
- **THEN** the PDF says "Peru", shows Peru's figures, has no country table, and is named `…_PE.pdf`

#### Scenario: In the UI language

- **WHEN** the page is in English
- **THEN** the PDF's text is in English, with numbers and dates formatted for English

#### Scenario: Nothing loaded

- **WHEN** the figures are loading, the range is invalid, or usage metrics aren't configured
- **THEN** the button is disabled

#### Scenario: No events

- **WHEN** the loaded range has no events
- **THEN** the PDF shows totals of 0, the average as "—", and says there is no usage in the range instead of empty charts

#### Scenario: Shared reports in the PDF

- **WHEN** the loaded range holds 3 PDF downloads, 2 ZIP downloads and 4 shared reports and the admin downloads the usage PDF in Spanish
- **THEN** its "Reportes descargados" total reads 5 with the detail "3 en un PDF · 2 en un ZIP · 4 compartidos"

