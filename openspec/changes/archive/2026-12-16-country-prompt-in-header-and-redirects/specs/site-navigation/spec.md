## MODIFIED Requirements

### Requirement: Header navigation links

The header SHALL show the links "Inicio", "Análisis" and "Metodología" ("Home", "Analysis", "Methodology" in English) after the brand, on the light and the dark header. On the admin pages, the login included, the header SHALL show "Volver al inicio" ("Back to home" in English) and "Metodología" instead: "Volver al inicio" SHALL open the start page in the current language, and "Inicio" and "Análisis" SHALL NOT be shown. The link of the current section SHALL be marked as active (`aria-current="page"`).

- "Inicio" SHALL open the start page. It SHALL be active on the start page.
- "Análisis" SHALL resume the flow: it SHALL open the last flow page the user opened in this flow, while that page still has what it shows (the validation results need validation results, the analysis results and the report need analysis results, the layers page needs loaded farms; an upload page always qualifies). Otherwise it SHALL open the territorial analysis page when an analysis result exists, the polygon validation page when validation results exist, and the stage 1 upload page otherwise. The remembered page SHALL be dropped with the rest of the flow. On the start page without a selected country, activating it SHALL open the country explanation (`landing-page`, "Country explanation before starting") and stay there; opening the link in a new tab or window SHALL keep working. It SHALL be active on every page under `/polygons-validation`, `/territorial-analysis` and `/report-generation`.
- "Metodología" SHALL open the documentation page (`/documentation`) in the current language. It SHALL be active there.

The header SHALL NOT show the former module buttons ("Validación polígonos", "Análisis deforestación", "Generación reporte"); their removal belongs to GC-10.

#### Scenario: Start the analysis from the header

- **WHEN** a country is selected, no farms are loaded and the user clicks "Análisis" on the start page
- **THEN** the browser opens `/polygons-validation/upload-data`

#### Scenario: Resume after an analysis

- **WHEN** an analysis result exists, no flow page was opened in this flow yet, and the user, on the documentation page, clicks "Análisis"
- **THEN** the browser opens `/territorial-analysis`

#### Scenario: Back to the report

- **WHEN** analysis results exist, the user was on the report, opened the documentation and clicks "Análisis"
- **THEN** the browser opens `/report-generation`

#### Scenario: The remembered page lost its results

- **WHEN** the user was on the report, the country was changed (dropping the flow) and the user clicks "Análisis"
- **THEN** the browser opens `/polygons-validation/upload-data`

#### Scenario: Active link

- **WHEN** the user is on `/territorial-analysis/upload-data`
- **THEN** "Análisis" is marked as the current page and "Inicio" and "Metodología" are not

#### Scenario: Admin pages

- **WHEN** a logged-in admin is on `/admin/layers`
- **THEN** the header shows "Volver al inicio" and "Metodología", and not "Inicio" or "Análisis"

#### Scenario: Back to home from the admin

- **WHEN** a user on `/en/admin` clicks "Back to home"
- **THEN** the browser opens `/en`

#### Scenario: Analysis from the start page without a country

- **WHEN** no country is selected and the user clicks "Análisis" on the start page, in the bar or in the narrow-screen menu
- **THEN** the country explanation opens and the browser stays on the start page

#### Scenario: Analysis from the methodology without a country

- **WHEN** no country is selected and the user clicks "Análisis" on `/documentation`
- **THEN** the browser ends on the start page with the country explanation open

### Requirement: Navigation on narrow screens

Below 900 px wide the header SHALL move the "Inicio", "Análisis" and "Metodología" links into a menu button, and keep the brand, the country selector (once a country is selected, on every page but the start page) and the language menu on one line, so that the header never overflows horizontally and every link stays reachable.

#### Scenario: Phone

- **WHEN** `/polygons-validation/upload-data` is opened at a 390×844 viewport with Colombia selected
- **THEN** the header shows the brand, the menu button, the country selector and the language menu on one line, without horizontal scroll, and the menu lists the three links

#### Scenario: Phone on the start page

- **WHEN** the start page is opened at a 390×844 viewport with Colombia selected
- **THEN** the header shows the brand, the menu button and the language menu on one line, without the country selector or horizontal scroll
