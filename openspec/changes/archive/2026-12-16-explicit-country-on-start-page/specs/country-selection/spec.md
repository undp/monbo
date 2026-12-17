## MODIFIED Requirements

### Requirement: A single selected country, kept for the browser session

The application SHALL hold exactly one selected country (an ISO 3166-1 alpha-2 code) or none. The selection SHALL survive page reloads within the same browser tab session and SHALL NOT survive closing the tab. A stored country that is not among the countries with layers SHALL be discarded, together with the farms and results loaded for it. The previous multi-country preference stored under the `localStorage` key `deforestationAnalysis.selectedCountries` SHALL be removed.

#### Scenario: Reload keeps the country

- **WHEN** the user selected Ecuador and reloads `/polygons-validation/upload-data`
- **THEN** Ecuador is still the selected country and the start page is not shown

#### Scenario: New tab starts without a country

- **WHEN** the user opens the application in a new tab
- **THEN** no country is selected until the user chooses one

#### Scenario: Stored country no longer available

- **WHEN** the tab session holds CR and, after a reload, no layer lists CR
- **THEN** the selection is cleared and the user is shown the start page

#### Scenario: Stored country dropped with a flow loaded

- **WHEN** an analysis for EC is loaded, EC loses its last layer, and the user changes the language
- **THEN** the selection and the loaded farms and results are cleared, and the start page starts from an empty flow

### Requirement: Country choice on the start page

The start page SHALL let the user choose the analysis country among the countries with layers, and only those, as pills in its start bar. Each pill SHALL show the country's name, translated to the current language, and its silhouette. Choosing a pill SHALL select that country through the same rules as the header selector, including the restart confirmation once an analysis exists. At most one pill SHALL be selected at a time, and the pills SHALL be usable with the keyboard. The start page SHALL NOT select a country by itself: when the user arrives without one, no pill SHALL be selected, even when only one country has layers. A country chosen earlier in the tab session SHALL stay selected. The start bar SHALL show a loading state until the list of countries has been fetched. If fetching the list fails before any list has arrived, it SHALL show an error message asking the user to reload the page. When the list is empty it SHALL say that no country is available yet.

#### Scenario: Current countries

- **WHEN** the layers list the country codes EC, CO, and CR
- **THEN** the start bar shows the Colombia, Costa Rica, and Ecuador pills, and no pill for any other country

#### Scenario: Default and change

- **WHEN** a user in a new tab opens the start page and then chooses the Ecuador pill
- **THEN** no pill is highlighted and the button reads "Empezar" at first, and after the choice the Ecuador pill is highlighted and the button reads "Empezar en Ecuador"

#### Scenario: Keyboard selection

- **WHEN** a keyboard user tabs to the Costa Rica pill and presses Enter
- **THEN** Costa Rica becomes the selected country

#### Scenario: Countries cannot be fetched

- **WHEN** fetching the countries fails while the start page loads
- **THEN** the start bar shows an error message asking to reload the page, and the step cards are still shown

#### Scenario: New country appears without a frontend change

- **WHEN** an admin enables a layer for PE
- **THEN** after the next refresh the start bar shows a Peru pill with Peru's silhouette

#### Scenario: Start page cannot bypass the lock

- **WHEN** an analysis exists for CO and the user picks the Ecuador pill on the start page
- **THEN** the restart modal opens

#### Scenario: Back on the start page

- **WHEN** the user chose Ecuador, opened stage 1 and returns to the start page in the same tab
- **THEN** the Ecuador pill is still highlighted and the button reads "Empezar en Ecuador"
