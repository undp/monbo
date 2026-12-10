## Context

`ci.yml:66-79` classifies each changed file with a `case` whose patterns are shell globs, where `*` also matches `/`. The rules for `apps/web/src/test/fixtures/upload-templates/*` and `.../upload-examples/*` come before `apps/web/*`, which selects only the web job.

## Decisions

- Replace both rules with `apps/web/src/test/fixtures/*) api=true; web=true ;;`, placed where they are (before `apps/web/*`), with a comment naming the API tests that read the fixtures. Alternative rejected: one rule per fixture file, which the next fixture would forget again.
- Web-only fixtures (for example `regressionResults.json` is read by both; others only by the web) also start the API job. The cost is one extra API job on such a pull request; the benefit is that no API-read fixture can drift unchecked.

## Hazards (Step 2b)

- `.github/workflows/ci.yml`: the job names are the required checks (`docs/branch_protection.md`); renaming them is out of scope and this change does not touch them. A `case` pattern placed after `apps/web/*` would never match.
- `openspec/specs/continuous-integration/spec.md`: written only through the archive.

## Testing

The workflow has no automated test in the repository. Manual verification (task 1.2) runs the same `case` statement locally over a fixed file list.

## Data shape / API contract / cross-stack wiring

N/A.

## Signal tracing

N/A — the `api`/`web` outputs already exist; only which files set them changes.
