## MODIFIED Requirements

### Requirement: Module pages require a selected country

Every page under `/polygons-validation`, `/territorial-analysis`, and `/report-generation`, including their sub-pages, SHALL redirect to the start page when no country is selected. After that redirect the start page SHALL show the country explanation (`landing-page`, "Country explanation before starting"), so the user knows why they are there. Choosing a country there with "Continuar en {país}" SHALL open the page that was asked for, in the current language; that page then applies its own rules. The redirect SHALL NOT happen before the stored selection has been read. The start page and the admin pages SHALL NOT require a selected country.

#### Scenario: Direct link without a country

- **WHEN** a user in a new tab opens `/polygons-validation/upload-data`
- **THEN** they are redirected to the start page, which shows the country explanation

#### Scenario: Continue to the page asked for

- **WHEN** a user in a new tab opens `/en/territorial-analysis/upload-data`, is redirected to the start page, marks Ecuador in the modal and presses "Continue in Ecuador"
- **THEN** Ecuador is the selected country and the browser opens `/en/territorial-analysis/upload-data`

#### Scenario: Admin unaffected

- **WHEN** a user in a new tab opens `/admin/layers`
- **THEN** the admin page is shown without asking for a country

#### Scenario: Reload with a stored country

- **WHEN** Ecuador is the country of the tab session and the user reloads `/polygons-validation/upload-data`
- **THEN** the page is shown, with no redirect and no country explanation
