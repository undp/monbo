## Why

With the web's tests in their own CI job, the whole run still takes 212 s, because that job
takes 181 s and 162 s of it are the tests. Everything else ends in about 90 s.

## What Changes

- "Web tests" runs as three parallel jobs, each with a third of the test files (Vitest's
  `--shard`).
- The required check, "Tests, type-check, lint, build", passes only when the three and
  "Web type-check, lint, build" do.

Two parts would leave the tests as the slowest job, and four would gain nothing: the
type-check, lint and build would then set the time.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `continuous-integration`: the web's tests run in three jobs.

## Impact

- `.github/workflows/ci.yml` and the docs that describe CI.
