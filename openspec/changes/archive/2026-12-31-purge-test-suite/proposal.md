## Why

The web's CI job takes a median of 230 s, and 150 s of it are the unit tests
(331 runs since 2026-12-01). The suite holds 3,976 test blocks, and part of them can't
fail or repeat another test. The slowest file, `ManualFarmModal.test.tsx`, spends more
than half its time waiting for real 200 ms dialog fades, and the same waits make tests
time out when the machine is busy.

## What Changes

- Delete the tests that can't fail, repeat another test, test a library, or only check
  that a removed feature is still gone. Every delete is checked with mutants of our code:
  a mutant that only a deleted test catches brings that test back.
- MUI's transitions last 0 ms in the web tests, with every callback still run.
- `*.test.ts` files run in node instead of jsdom, unless they ask for a DOM.
- One test timeout for the whole web suite, instead of one per slow file.
- In CI, the web's tests run in parallel with its type-check, lint and build. The
  required check keeps its name and passes only when both jobs do.
- `Detect changes` asks GitHub for the pull request's files up to three times.

## Non-goals

- Any change to application code, the numeric baseline or the regression results.
- Renaming a required check or touching the rulesets.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `continuous-integration`: the web runs in two jobs that one required check reports, and
  change detection retries.
- `frontend-unit-tests`: which environment a test runs in, transitions of 0 ms, and no
  test that the removed static templates are still gone.

## Impact

- `.github/workflows/ci.yml`, `apps/web/vitest.config.mts`, `apps/web/src/test/`.
- Test files of both apps.
- `apps/web/package.json`: `react-transition-group` (already installed through MUI) and
  its types become dev dependencies.
- `CLAUDE.md`, `README.md`, `apps/web/README.md`, `docs/branch_protection.md`.
