## ADDED Requirements

### Requirement: The step's template downloads follow the selected country

Methods 1 and 3 SHALL download the selected country's generated template (method 3's variant without coordinates), in the page's language, saved as a file without leaving the page. While the country's fields load, both downloads SHALL be disabled. If the fields can't be loaded, both SHALL stay disabled and a message SHALL say the template can't be downloaded now and to reload the page. No template SHALL be downloaded from a static file.

#### Scenario: Method 1's template

- **WHEN** CO is selected, its fields are loaded and the user activates "Plantilla" in method 1 in Spanish
- **THEN** the browser saves `m1-upload-file-template-co-es.xlsx`, generated from CO's fields

#### Scenario: Method 3's template

- **WHEN** the same user activates "Plantilla" in method 3
- **THEN** the browser saves `m1-upload-file-template-geo-co-es.xlsx`, without coordinate columns

#### Scenario: The fields are loading

- **WHEN** the user selected a country and its fields haven't arrived
- **THEN** the template downloads of methods 1 and 3 are disabled

#### Scenario: The fields failed

- **WHEN** `GET /fields` failed for the selected country
- **THEN** the template downloads of methods 1 and 3 are disabled, with a message saying to reload the page
