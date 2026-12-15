## ADDED Requirements

### Requirement: Every PDF of a report uses the country's upload fields

Every PDF of a report SHALL be rendered with the selected country's upload fields from the flow state: the preview, the complete report, a large report's one-farm preview, and each PDF of the per-farm ZIP. While the fields are not loaded, the report SHALL stay available and SHALL be rendered as before per-country fields. A complete report pre-rendered for other fields SHALL NOT be downloaded: a change of fields SHALL render it again. The fields SHALL NOT change which layer images are fetched.

#### Scenario: ZIP of separated reports

- **WHEN** CO has a custom field in the report and the user downloads the per-farm ZIP
- **THEN** each PDF of the ZIP shows that field on its farm's sheet, as the complete report does

#### Scenario: Fields arrive after the pre-render

- **WHEN** the complete report was pre-rendered and the selected country's fields then change
- **THEN** the download renders the report again with the new fields, and the layer images are not fetched again
