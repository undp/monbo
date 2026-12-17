## MODIFIED Requirements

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
