## ADDED Requirements

### Requirement: The admin is on the type scale and the guard covers the whole web

The admin (`/admin` and its sections) SHALL use only the six sizes of the type scale. The type-scale
guard test SHALL scan every source file of the web app except test files and the PDF report's
`utils/report` folder. A new component anywhere else in the web source that sets a size off the
scale SHALL make it fail.

#### Scenario: The usage dashboard

- **WHEN** an admin opens `/admin/usage`
- **THEN** the headline count is 42 px and the section titles 20 px

#### Scenario: A new screen off the scale

- **WHEN** a developer adds a component under `apps/web/src/hooks` or a new page folder with
  `fontSize: 15` and runs the web tests
- **THEN** the type-scale test fails and names that file, line and value

#### Scenario: The PDF report

- **WHEN** the web tests run
- **THEN** the sizes in `utils/report` (in points) are not checked against the scale
