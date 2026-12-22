# Country Selection

## Purpose

Define how the analysis country is chosen first: the landing page's country cards (only the
countries that have layers), the `/` and `/home` routes, the single selected country and its
persistence, the header selector and its lock after an analysis, layer lists limited to that
country, and the upload template without a country column.
## Requirements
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

### Requirement: Country selector in the header

On every page except the start page and the admin pages, the header SHALL show the selected country's name, placed to the left of the language menu, as a control that lists the available countries. The name SHALL show on every screen width, cut with an ellipsis when it doesn't fit. The header SHALL NOT show the selector when no country is selected, nor on the start page, where the start bar's pills show and change the country. Changing the country from the header SHALL ask for the same confirmation as anywhere else. The country SHALL NOT be repeated in the flow header.

#### Scenario: Selector shows the current country

- **WHEN** the selected country is CO, the language is Spanish, and the user is on `/polygons-validation`
- **THEN** the header shows "Colombia" to the left of the language icon

#### Scenario: Follows the start page's pills

- **WHEN** the user chooses the Costa Rica pill on the start page and then opens stage 1
- **THEN** the header shows "Costa Rica"

#### Scenario: Shown on the start page

- **WHEN** a country is selected and the user is on the start page
- **THEN** the start bar's highlighted pill shows the country, and the header shows no country selector

#### Scenario: Phone

- **WHEN** the selected country is CO, the user is on `/polygons-validation` and the viewport is 390 px wide
- **THEN** the header shows "Colombia" next to the pin, without horizontal scroll

#### Scenario: Hidden on the start page

- **WHEN** Colombia is selected and the user is on `/` or `/en`
- **THEN** the header shows no country selector

#### Scenario: No country selected

- **WHEN** no country is selected and the user is on `/documentation`
- **THEN** the header shows no country selector

### Requirement: Changing the country before an analysis

While no deforestation analysis result exists, choosing a different country from the header or the landing page SHALL change the selected country immediately. It SHALL keep the uploaded farms, discard the polygon validation results as a new upload does (their country alerts were computed for the previous country, so the user validates again), and update the country of every retained farm to the new selection. It SHALL clear the layers selected for the deforestation analysis and for the report. Any in-flight analysis or polygon validation for the previous selection SHALL NOT publish results. This SHALL apply on any page, including the direct deforestation upload page.

When the change discards validation results that existed, the application SHALL show an informational notice saying the validation was cleared because it checked the previous country, and that the polygons have to be validated again. When, in addition, the user is on the polygon validation results page (`/polygons-validation`, in any language), the application SHALL navigate to the polygon validation upload page (`/polygons-validation/upload-data`) in the current language, with the farms and the upload list kept, so the user can validate again. On every other page the user SHALL stay where they are. When no validation results existed, the change SHALL show no notice and SHALL NOT navigate, except that a polygon validation that was in flight on the upload page SHALL end there: its response SHALL be dropped, the page SHALL leave its loading screen with the farms kept, and the notice that the validation was cleared SHALL be shown.

#### Scenario: Change during polygon validation

- **WHEN** the user has validated 10 polygons under CO and picks Ecuador in the header
- **THEN** the selected country is EC, the 10 polygons remain, the validation results are discarded, every retained farm has `country: "EC"`, and no layer is selected

#### Scenario: Country alerts do not outlive the country

- **WHEN** a farm shows a country alert from a validation under CO and the user picks Ecuador before any analysis
- **THEN** the validation results are null, so the alert disappears until the farms are validated again under EC

#### Scenario: Change on the validation results page goes back to the upload page

- **WHEN** the user is on `/polygons-validation` with validation results under CO, no analysis exists, and the user picks Peru in the header
- **THEN** the application navigates to `/polygons-validation/upload-data` with the farms still listed, and a notice says the validation was cleared and the polygons have to be validated again

#### Scenario: Results page in English

- **WHEN** the user is on `/en/polygons-validation` with validation results and picks another country before any analysis
- **THEN** the application navigates to `/en/polygons-validation/upload-data`

#### Scenario: Change on a stage 2 page keeps the page

- **WHEN** the user is on `/territorial-analysis/layers` with validation results under CO, no analysis exists, and the user picks Peru
- **THEN** the user stays on the layers page, and the notice says the validation was cleared

#### Scenario: Change without a validation

- **WHEN** no validation results exist and the user picks another country before any analysis
- **THEN** no notice is shown and the page does not change

#### Scenario: Change while an analysis is running

- **WHEN** the user selects Ecuador while an analysis of Colombian layers is still in flight
- **THEN** the Colombian response is ignored, no analysis is sent with an empty layer list, and the user can select Ecuadorian layers

#### Scenario: Change while a polygon validation is in flight

- **WHEN** the user submits farms on the polygon validation upload page under CO and picks Ecuador in the header before the validation response arrives
- **THEN** the response computed for CO is dropped, the validation results stay null, the user stays on the upload page with the farms kept and no loading screen, and the notice says the validation was cleared and the polygons have to be validated again

### Requirement: Country locked after an analysis, with a restart confirmation

Once a deforestation analysis result exists, choosing a different country SHALL NOT change it directly. It SHALL open a modal explaining that changing the country requires starting a new analysis and uploading the polygons again. The lock SHALL depend only on whether an analysis result exists, not on the current page. The same rule SHALL apply when the choice is made on the start page.

- If the user accepts, the application SHALL clear the farms, the polygon validation results, the analysis results, and the analysis and report parameters, SHALL set the new country, and SHALL navigate to the start page.
- If the user cancels, nothing SHALL change and the user SHALL stay on the same page.

#### Scenario: Accept restart

- **WHEN** an analysis exists for CO, the user picks Costa Rica in the header, and accepts the modal
- **THEN** all loaded data is cleared, the selected country is CR, and the browser shows the start page

#### Scenario: Cancel restart

- **WHEN** an analysis exists for CO, the user picks Costa Rica in the header, and cancels the modal
- **THEN** the selected country is still CO, the analysis results are intact, and the page does not change

#### Scenario: Locked on the validation page too

- **WHEN** an analysis exists and the user goes back to `/polygons-validation` and picks another country
- **THEN** the restart modal opens

### Requirement: Layer choices restricted to the selected country

The deforestation modal on the polygon validation page and the deforestation upload page SHALL NOT show a country selector. They SHALL list only the layers whose countries include the selected country. When the selected country has no layers, they SHALL show a message saying no layers are available.

#### Scenario: Layers for Costa Rica

- **WHEN** the selected country is CR and the user opens the deforestation modal
- **THEN** the modal lists GFW, TMF, and MOCUPP, and shows no country selector

#### Scenario: Country left without layers

- **WHEN** every layer for the selected country is disabled during the session
- **THEN** the modal shows the "no layers available" message and the continue button stays disabled

### Requirement: Upload template without a country column

The farm upload templates (en and es) SHALL NOT contain a country column, and the upload SHALL NOT require one. Every uploaded farm SHALL be assigned the selected country before it is sent to the API. A country column present in an older file SHALL be used only as a check: when any of its non-empty values differs from the selected country, the upload SHALL be rejected with a translated message naming the countries found. A column that is empty or names only the selected country SHALL be accepted.

#### Scenario: New template

- **WHEN** the user downloads the upload template
- **THEN** it has no "país"/"country" column

#### Scenario: Farms take the selected country

- **WHEN** the selected country is EC and the user uploads a file without a country column
- **THEN** every farm returned by the API has `country: "EC"` and the report cover shows Ecuador's code

#### Scenario: Old template for the selected country

- **WHEN** the selected country is CO and the user uploads an older file whose country column says CO, or is empty
- **THEN** the upload succeeds and every farm has `country: "CO"`

#### Scenario: Old template with farms in another country

- **WHEN** the selected country is CO and the user uploads an older file whose country column says EC for some rows
- **THEN** the upload is rejected with a message naming Ecuador and asking for one country per upload, and no farm is sent to the API

### Requirement: Country and layer lists refreshed on demand

The frontend SHALL fetch the country list and the selected country's layer list when the app loads, when the selected country or language changes, and every five minutes. It SHALL also refetch both lists when the tab becomes visible again or the window regains focus, and SHALL refetch the selected country's layer list when the deforestation modal on the polygon validation page opens and when the deforestation upload page opens. The report's layer selection SHALL NOT trigger a refetch, because it lists the layers already analyzed.

On-demand refetches of a list SHALL be skipped while a fetch of that list is in flight, or when one started less than 30 seconds earlier (for the layer list, for the same country). A refetched list SHALL be handled exactly like a polled one.

#### Scenario: Layer enabled while the user is on another tab

- **WHEN** a user has the upload page open for CR, an admin enables a new CR layer, and the user switches back to the tab more than 30 seconds after the last fetch
- **THEN** the layers are fetched again and the new layer is listed without a reload

#### Scenario: Layer enabled before opening the modal

- **WHEN** an admin enables a new CR layer and, more than 30 seconds after the last fetch, a user with CR selected opens the deforestation modal on the polygon validation page
- **THEN** the layers are fetched again and the modal lists the new layer once the response arrives

#### Scenario: New country appears on return to the tab

- **WHEN** an admin enables the first layer for PE while a user has the landing page open on another tab, and the user switches back more than 30 seconds after the last fetch
- **THEN** the countries are fetched again and the landing page shows a Peru card

#### Scenario: Repeated triggers within the gap

- **WHEN** the tab becomes visible, the window gains focus, and the deforestation modal opens, all within 30 seconds of the last layer fetch
- **THEN** no further layer request is sent

#### Scenario: The poll keeps running

- **WHEN** no on-demand trigger happens for five minutes
- **THEN** both lists are fetched by the poll, as before

### Requirement: /home redirects to the start page

`/[locale]/home` SHALL NOT render a page of its own. It SHALL answer a permanent redirect (HTTP 308) to the start page of the same language (`/[locale]`), whether or not a country is selected, like the other retired routes. Every in-app redirect that returns the user to the start of the flow SHALL go to the start page. The header's "Home" button and the header logo SHALL go to the start page.

#### Scenario: Spanish

- **WHEN** the user opens `/es/home`
- **THEN** the response is a 308 and the browser ends on the Spanish start page (`/es`, served as `/`)

#### Scenario: English

- **WHEN** the user opens `/en/home`
- **THEN** the response is a 308 and the browser ends on `/en`

#### Scenario: Data cleared on a module page

- **WHEN** the user is on `/polygons-validation` and the loaded farms are cleared
- **THEN** the browser navigates to the start page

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

