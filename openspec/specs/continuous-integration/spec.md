# Continuous Integration

## Purpose

Define the checks that gate a pull request for each package and for the infrastructure, which ones
run for a given change, when they run, and how they are enforced as required checks on `main` and
`dev`.
## Requirements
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

### Requirement: API CI pipeline

A GitHub Actions job named "Test and static checks" in the CI workflow SHALL validate the API on every eligible pull request that change detection selects for it. It SHALL run, in `apps/api`, `uv sync --frozen`, `uv run pytest` (including the deterministic numeric baseline), and the lint/type checks (ruff, black, mypy). A temporary report-only bootstrap using `continue-on-error` MAY be used only to expose inherited failures while the repair tasks are in progress. It SHALL be visibly documented as staging and SHALL NOT satisfy the final acceptance requirement. Once pytest and the static checks are repaired, all `continue-on-error` settings SHALL be removed.

#### Scenario: Bootstrap CI reports inherited failures

- **WHEN** the API workflow is first introduced while documented inherited pytest/static-check failures remain
- **THEN** pytest, ruff, black, and mypy still execute and report their results
- **AND** any `continue-on-error` is identified as temporary report-only staging with a linked removal task

#### Scenario: API checks gate a pull request

- **WHEN** an eligible pull request touches the API
- **THEN** CI runs `uv sync --frozen`, `uv run pytest`, and ruff/black/mypy
- **AND** none of those validation steps uses `continue-on-error`
- **AND** the pull request is blocked if any step fails

### Requirement: Required checks enforce merge blocking

Repository rulesets SHALL require the final frontend and API job checks on both `main` and `dev`. Workflow failure semantics alone are insufficient: the required check names SHALL be recorded and a failing required check SHALL prevent merging. Each ruleset SHALL target its branch by name (`refs/heads/main`, `refs/heads/dev`) and SHALL NOT target `~DEFAULT_BRANCH`, so changing the default branch cannot move or remove a branch's protection. Both branches SHALL require a pull request, block force pushes and deletions, and keep an empty bypass list. The required checks are job names ("Test and static checks", "Tests, type-check, lint, build"). Moving a job to another workflow SHALL NOT change its name. A job SHALL be renamed only together with the required checks of the rulesets that require it: `dev`'s when the rename merges into `dev`, and `main`'s when the release carrying it merges into `main`. The procedure SHALL be documented. A required job MAY be satisfied by being skipped through its own condition, and SHALL NOT be satisfied by being skipped because a job it depends on failed.

#### Scenario: Branch protection rejects a failing change

- **WHEN** either required frontend or API check fails on a ready-for-review pull request into `main` or `dev`
- **THEN** repository merge controls report the required check as unsuccessful
- **AND** the pull request cannot be merged until both required checks pass

#### Scenario: Protection survives a default-branch change

- **WHEN** the repository's default branch changes
- **THEN** `main` and `dev` keep exactly the rules they had before

#### Scenario: No direct pushes to protected branches

- **WHEN** someone pushes commits directly to `main` or `dev`
- **THEN** the push is rejected and the change must arrive through a pull request

#### Scenario: Workflows merged without touching the rulesets

- **WHEN** the API and frontend jobs move into a single workflow file
- **THEN** the rulesets still match both checks by their unchanged job names

#### Scenario: Renaming a required check

- **WHEN** a pull request renames the frontend job from "Type-check, lint, build" to "Tests, type-check, lint, build"
- **THEN** an admin replaces the old name with the new one in the `dev` ruleset right before it merges, and in the `main` ruleset right before the release that carries it merges
- **AND** at no point does a ruleset require a check that the branch's workflow no longer reports

### Requirement: CI triggers on ready-for-review only

The CI workflow SHALL run for pull requests whose base branch is `dev` or `main`, on `opened`, `synchronize`, and `ready_for_review` events. Its jobs SHALL be skipped while a pull request is in draft, through a job-level condition (`github.event.pull_request.draft == false`) that also prevents fail-open detection from running them. Pull requests into any other base branch SHALL NOT trigger it. A new push to a pull request SHALL cancel that pull request's run in progress.

#### Scenario: Draft PRs skip CI

- **WHEN** a pull request is in draft state
- **THEN** the CI jobs are skipped

#### Scenario: Marking ready triggers CI

- **WHEN** a draft pull request is marked ready for review
- **THEN** the CI workflow runs

#### Scenario: Release pull request into main

- **WHEN** a ready-for-review pull request from `dev` into `main` is opened
- **THEN** the CI workflow runs and reports both required checks

#### Scenario: Stacked pull request

- **WHEN** a pull request targets a feature branch
- **THEN** the CI workflow does not run

#### Scenario: Superseded run is cancelled

- **WHEN** a new commit is pushed while the pull request's previous run is in progress
- **THEN** the previous run is cancelled and the new one reports the checks for the new head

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

### Requirement: Terraform job in the CI workflow

The CI workflow SHALL include a `Terraform` job, selected by change detection when a pull request changes a path under `infra/` or the CI workflow file, and run under the same draft and fail-open rules as the package jobs. It SHALL NOT be a required check unless the rulesets are explicitly changed to require it, and the documentation SHALL state how to add it.

#### Scenario: Infrastructure pull request

- **WHEN** a ready-for-review pull request into `dev` changes `infra/terraform/apps/main.tf`
- **THEN** the `Terraform` job runs, and the package jobs are skipped unless their apps changed too

#### Scenario: Detection failure

- **WHEN** change detection fails
- **THEN** the `Terraform` job runs along with the package jobs

