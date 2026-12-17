## MODIFIED Requirements

### Requirement: Retired stage 2 URLs redirect permanently

A request for `/deforestation-analysis` or any path below it, with or without a language prefix, SHALL answer a permanent redirect (HTTP 308) to the same path under `/territorial-analysis`. The redirect SHALL keep the language prefix as it was requested (none, `/es` or `/en`), the rest of the path and the query string. It SHALL be answered before the language routing, so the new URL carries the old URL's language; the language routing then applies to it as to any other URL (a saved language wins over the prefix, see site-navigation). Paths that only start with the same letters (for example `/deforestation-analysis-old`) SHALL NOT be redirected.

#### Scenario: Spanish URL with a prefix

- **WHEN** the browser, without a saved language, requests `/es/deforestation-analysis`
- **THEN** the response is a 308 to `/es/territorial-analysis`, and the page finally shows in Spanish at `/territorial-analysis`

#### Scenario: Prefix against a saved language

- **WHEN** the browser, with English saved, requests `/es/deforestation-analysis`
- **THEN** the response is a 308 to `/es/territorial-analysis`, and the page finally shows in English at `/en/territorial-analysis`

#### Scenario: English sub-page

- **WHEN** the browser requests `/en/deforestation-analysis/upload-data`
- **THEN** the response is a 308 to `/en/territorial-analysis/upload-data`

#### Scenario: No prefix and a query string

- **WHEN** the browser requests `/deforestation-analysis?source=pdf`
- **THEN** the response is a 308 to `/territorial-analysis?source=pdf`

#### Scenario: Unrelated path

- **WHEN** the browser requests `/deforestation-analysis-old`
- **THEN** it is not redirected to `/territorial-analysis`
