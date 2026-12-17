## MODIFIED Requirements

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
  - reports downloaded, as one PDF and as a ZIP;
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
