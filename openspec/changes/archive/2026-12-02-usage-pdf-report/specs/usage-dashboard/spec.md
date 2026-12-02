## ADDED Requirements

### Requirement: Usage PDF report

The usage page SHALL offer a "Download report (PDF)" button ("Descargar informe (PDF)") that builds, in the browser, a PDF of the figures on screen: the same range and the same country selection, in the UI language. It SHALL be enabled only while the figures of the current range and country are loaded, and SHALL be disabled while the PDF is being built. Building it SHALL NOT call the API again and SHALL NOT record a usage event. A failure SHALL show an error on the page.

The PDF SHALL hold, in A4 portrait:
- a header with the Monbo logo, the title "Monbo usage" ("Uso de Monbo"), the selected country's name or "All countries", the range's first and last day, and the date it was generated;
- the totals of the page's tiles: sessions; farm uploads and the average farms per upload; analyses and the sessions that analyzed; reports requested and the sessions that requested them; reports downloaded, as one PDF and as a ZIP;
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
