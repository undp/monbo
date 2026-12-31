Run API commands from `apps/api` and web commands from `apps/web`.

## 1. Baseline

- [x] 1.1 Time both suites over 10 full runs on unmodified `dev` and list the tests whose
  result changes between runs.
- [x] 1.2 Measure CI since 2026-12-01: wall time, time per job, and the cause of each
  failure.
- [x] 1.3 List the tests that caught a real mistake in the last 30 days, in pull requests
  and in local runs. They are exempt from group 3.

## 2. Speed

Files: apps/web/vitest.config.mts, apps/web/src/test/setup.ts, apps/web/src/test/setup.dom.ts, apps/web/package.json, .github/workflows/ci.yml

- [x] 2.1 Transitions of 0 ms (design D2), and one test timeout for the suite.
- [x] 2.2 `*.test.ts` in node and `*.test.tsx` in jsdom (design D3).
- [x] 2.3 Split the web job in two behind the same required check (design D4), and retry
  the file list in `Detect changes`.

## 3. Purge

- [x] 3.1 Classify every test as keep, trim or delete (design D1).
- [x] 3.2 Delete the API's, and what they leave unused.
- [x] 3.3 Delete the web's, and what they leave unused.
- [x] 3.4 Run mutants of the lines the deleted tests cover, and restore each test that is
  the only one to catch a mutant.
- [x] 3.5 Make `test_label_on_a_production_field_is_400` reach the rule it names. Mutant:
  the label check of a builtin field in `modules/admin/fields.py` never fires.

## 4. Docs and numbers

- [x] 4.1 Update `CLAUDE.md`, `README.md`, `apps/web/README.md` and
  `docs/branch_protection.md`.
- [x] 4.2 Run both suites 10 times again, and compare coverage before and after.
