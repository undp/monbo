## MODIFIED Requirements

### Requirement: The upload templates parse

The suite SHALL read the default upload templates, kept as test fixtures in `src/test/fixtures/upload-templates/` (`m1-upload-file-template-en.xlsx` and `-es.xlsx`, and option 3's `-geo-` ones), through `loadExcelFileFarmsData`, the same function the upload page uses. The templates generated from the default configuration SHALL equal these fixtures in rows 1 to 3. No upload template SHALL be served from `public/files/`. Every header in each template's header row SHALL map to a known farm attribute, the example row SHALL NOT be returned as a farm, and farm rows added after it SHALL be returned with their fields mapped.

#### Scenario: Empty template

- **WHEN** an unmodified template is loaded, in its own language, with a selected country
- **THEN** no farms and no error messages are returned

#### Scenario: Filled template

- **WHEN** a template gets one complete farm row after the example row, with two documents
- **THEN** one farm is returned with its producer, production date as an ISO string, coordinates and both documents, and no error messages

#### Scenario: A template header stops matching

- **WHEN** a header in a template is renamed so that no attribute recognizes it
- **THEN** the template test fails

#### Scenario: No template is served

- **WHEN** the suite lists `public/files/`
- **THEN** it holds no `m1-upload-file-template` file
