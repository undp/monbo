## MODIFIED Requirements

### Requirement: Frontend CI pipeline

The CI workflow SHALL validate the frontend on every eligible pull request that change detection selects for it, in parallel jobs in `apps/web`, each installing with a frozen lockfile:

- "Web tests" SHALL run the unit tests (`pnpm test`) in three jobs, each with a third of the test files, and a failure in one SHALL NOT stop the others;
- "Web type-check, lint, build" SHALL check the generated API types and run the type-check (`tsc --noEmit`), lint and build.

One more job, named "Tests, type-check, lint, build", SHALL report them as one check, the required one, and SHALL pass only when all of them succeeded. It SHALL run whenever the frontend is selected, also when a job it needs failed or was cancelled, because a skipped job counts as a passed required check. The workflow SHALL cache the pnpm store and `.next/cache` to keep runs fast. `start:standalone` SHALL NOT be represented as a CI step; it is a separate documented manual acceptance check for PR 8.

#### Scenario: Frontend checks gate a pull request

- **WHEN** an eligible pull request touches the frontend
- **THEN** CI runs `pnpm install --frozen-lockfile`, `tsc --noEmit`, lint, the unit tests, and build
- **AND** the pull request is blocked if any step of any of those jobs fails

#### Scenario: A failing web unit test blocks the pull request

- **WHEN** an eligible pull request into `dev` or `main` makes a web unit test fail
- **THEN** the "Tests, type-check, lint, build" check fails and the pull request cannot be merged

#### Scenario: Build caches are reused

- **WHEN** the frontend jobs run
- **THEN** each restores the pnpm store, and the one that builds restores and saves `.next/cache`

#### Scenario: A web job that didn't finish never passes the check

- **WHEN** any web job fails, is cancelled or is skipped while the frontend is selected
- **THEN** "Tests, type-check, lint, build" fails

#### Scenario: Every web test file runs once

- **WHEN** the three "Web tests" jobs run
- **THEN** each test file runs in exactly one of them
