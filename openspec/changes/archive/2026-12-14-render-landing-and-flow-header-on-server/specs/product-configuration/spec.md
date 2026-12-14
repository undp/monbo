## MODIFIED Requirements

### Requirement: The web loads its configuration before rendering

The web SHALL fetch `GET /config` before it renders any page that reads the configuration, and
SHALL render that content only after the configuration has loaded. The pages that wait are the
body of every flow stage page (`/polygons-validation`, `/territorial-analysis` and
`/report-generation`, with their sub-pages), the methodology page (`/documentation`) and every
admin page (`/admin`, the login included). The start page and the flow header (with its stepper)
read no setting and SHALL NOT wait: they SHALL be rendered on the server. Every display of
thresholds (labels, flags, colours, exports, the PDF report) SHALL use the loaded values; no
threshold SHALL be read before the configuration loads. If the configuration cannot be loaded, the
waiting content SHALL be replaced by an error with a way to retry, in the user's language, instead
of rendering with default values.

#### Scenario: Labels use the API's threshold

- **WHEN** `GET /config` returns `overlapThresholdPercentage` 1 and an overlap of 0.4% is shown
- **THEN** it is displayed as "< 1%"

#### Scenario: API unreachable at load

- **WHEN** `GET /config` fails and the user opens `/polygons-validation/upload-data`
- **THEN** the flow header shows, and under it a translated error with a retry action replaces the
  page's body; no module page is rendered

#### Scenario: The start page doesn't wait

- **WHEN** the user opens `/` and `GET /config` has not answered
- **THEN** the hero, the three step cards and the start bar are shown, from the server's HTML

### Requirement: The configuration wait stays clear of the header

While the web waits for `GET /config`, and when it shows the error with a retry, its content SHALL
sit below the application header, and on a flow stage page below the flow header too. The start
page never waits, so it SHALL NOT draw any band behind its transparent header.

#### Scenario: Start page while loading

- **WHEN** the user opens `/` and `GET /config` has not answered
- **THEN** no wait is shown and no band is drawn: the start page does not wait

#### Scenario: Start page after an error

- **WHEN** the user opens `/en` and `GET /config` fails
- **THEN** the start page is unaffected: it shows no error, because it never reads the configuration

#### Scenario: Another page

- **WHEN** the user opens `/territorial-analysis` and `GET /config` has not answered
- **THEN** the flow header with its stepper is shown, and the loading card is below it; no band is
  drawn

#### Scenario: The methodology after an error

- **WHEN** the user opens `/en/documentation` and `GET /config` fails
- **THEN** the error with "Retry" shows below the application header
