## MODIFIED Requirements

### Requirement: Frontend CI pipeline

The CI workflow SHALL validate the frontend on every eligible pull request that change detection selects for it, in two parallel jobs in `apps/web`, each installing with a frozen lockfile:

- "Web tests" SHALL run the unit tests (`pnpm test`);
- "Web type-check, lint, build" SHALL check the generated API types and run the type-check (`tsc --noEmit`), lint and build.

A third job named "Tests, type-check, lint, build" SHALL report both as one check, the required one, and SHALL pass only when both jobs succeeded. It SHALL run whenever the frontend is selected, also when a job it needs failed or was cancelled, because a skipped job counts as a passed required check. The workflow SHALL cache the pnpm store and `.next/cache` to keep runs fast. `start:standalone` SHALL NOT be represented as a CI step; it is a separate documented manual acceptance check for PR 8.

#### Scenario: Frontend checks gate a pull request

- **WHEN** an eligible pull request touches the frontend
- **THEN** CI runs `pnpm install --frozen-lockfile`, `tsc --noEmit`, lint, the unit tests, and build
- **AND** the pull request is blocked if any step of either job fails

#### Scenario: A failing web unit test blocks the pull request

- **WHEN** an eligible pull request into `dev` or `main` makes a web unit test fail
- **THEN** the "Tests, type-check, lint, build" check fails and the pull request cannot be merged

#### Scenario: Build caches are reused

- **WHEN** the frontend jobs run
- **THEN** both restore the pnpm store, and the one that builds restores and saves `.next/cache`

#### Scenario: A web job that didn't finish never passes the check

- **WHEN** either web job fails, is cancelled or is skipped while the frontend is selected
- **THEN** "Tests, type-check, lint, build" fails

### Requirement: Change detection decides which package jobs run

A single workflow (`.github/workflows/ci.yml`) SHALL hold the API job, the frontend job, and a change-detection job that runs first. Change detection SHALL classify every file of the pull request against its base branch, not only the latest push:

- a path under `apps/api/` SHALL select the API job;
- a path under `apps/web/` SHALL select the frontend job;
- `apps/api/openapi.json` SHALL select both jobs, because the frontend's generated types derive from it;
- a path under `apps/web/public/files/` or `apps/web/src/test/fixtures/` SHALL select both jobs, because the API's test suites read the web's upload examples and the web's copies of API data kept in its test fixtures (the default upload template and examples, the default and acceptance upload fields, the reserved names and the regression results);
- a change to the CI workflow file SHALL select both.

The package jobs SHALL be skipped through their job-level condition when they are not selected. The workflow SHALL NOT use a workflow-level `paths` filter. Detection SHALL ask for the pull request's files up to three times before it fails, and SHALL fail open:

- if the detection job fails, both package jobs SHALL run;
- if the pull request's file list cannot be read in full, both package jobs SHALL run.

Detection SHALL NOT depend on third-party actions and SHALL run with read-only permissions.

#### Scenario: Docs-only pull request

- **WHEN** a ready-for-review pull request into `dev` changes only files under `docs/`
- **THEN** both package jobs are skipped by their condition
- **AND** both required checks count as passed, and the pull request can be merged

#### Scenario: API-only pull request

- **WHEN** a pull request changes only files under `apps/api/`
- **THEN** "Test and static checks" runs and "Tests, type-check, lint, build" is skipped

#### Scenario: Frontend-only pull request

- **WHEN** a pull request changes only files under `apps/web/`
- **THEN** "Tests, type-check, lint, build" runs and "Test and static checks" is skipped

#### Scenario: Workflow change runs everything

- **WHEN** a pull request changes `.github/workflows/ci.yml`
- **THEN** both package jobs run

#### Scenario: Later push widens the scope

- **WHEN** a pull request that only changed docs receives a push that changes `apps/api/`
- **THEN** the run for that push runs "Test and static checks"

#### Scenario: Detection failure never skips tests

- **WHEN** the change-detection job fails, or the pull request has more files than the API can list
- **THEN** both package jobs run

#### Scenario: Contract change runs the frontend too

- **WHEN** a pull request changes `apps/api/openapi.json`
- **THEN** both "Test and static checks" and "Tests, type-check, lint, build" run

#### Scenario: Upload template change runs the API too

- **WHEN** a pull request changes only a file under `apps/web/public/files/`
- **THEN** both package jobs run

#### Scenario: Default template fixture change runs the API too

- **WHEN** a pull request changes only a file under `apps/web/src/test/fixtures/upload-templates/`
- **THEN** both package jobs run

#### Scenario: A web fixture the API reads

- **WHEN** a pull request changes only `apps/web/src/test/fixtures/defaultUploadFields.json`
- **THEN** both package jobs run

#### Scenario: One bad answer from GitHub's API

- **WHEN** the first request for the pull request's files fails and the second succeeds
- **THEN** detection succeeds and selects the jobs as usual
