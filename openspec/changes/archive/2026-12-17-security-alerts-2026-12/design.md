## Context

Dependabot's alerts 277, 279, 280, 283 and 284 fail with "Dependabot cannot update … to a non-vulnerable version". pnpm itself can resolve all of them.

| Package | Comes from | Declared range | Patched | Used for |
|---|---|---|---|---|
| `cross-spawn` | `eslint` 9.39.5 | `^7.0.6` | 7.1.1 | Lint. The advisories are Windows-only |
| `vite` | `vitest` and `@vitest/mocker` (peer) | `^8.0.0` among others | 8.3.7 | Tests. The advisory needs a dev server exposed with `--host` or `server.host` |
| `unzipper` | `exceljs` 4.4.0 | `^0.10.11` | 0.12.5 | `exceljs`'s streaming reader. The advisory is in `Extract`, which `exceljs` never calls |

`exceljs` requires `unzipper` in one file, `lib/stream/xlsx/workbook-reader.js`. The app never uses that reader, and the browser loads `exceljs`'s prebundled `dist/exceljs.min.js`.

## Goals / Non-Goals

**Goals:** close the five alerts with the smallest lockfile change, following the existing override policy.

**Non-Goals:** see the proposal.

## Decisions

1. **`cross-spawn` is refreshed in the lockfile**, with `pnpm update cross-spawn --depth Infinity`. The patched version is in `eslint`'s range, so the spec forbids an override.
2. **`vite` is also refreshed in the lockfile.** `pnpm update` doesn't move an automatically installed peer. Adding `vite@~8.3.8` as a dev dependency and removing it does: pnpm keeps the resolved version, and `package.json` ends unchanged. The patch line 8.3.x is enough, so 8.4 is left to a normal update.
   - Rejected: keeping `vite` as a direct dev dependency. Nothing in the app imports it, and `vitest` already chooses it.
   - Rejected: an override scoped to `vitest`. Tested: pnpm reports an unmet peer and keeps 8.3.4.
3. **`unzipper` gets a scoped override**, `"exceljs>unzipper": "^0.12.5"`, because `^0.10.11` excludes every patched version. It also drops the deprecated `fstream` and its `rimraf` 2.
   - Rejected: dismissing the alert. It is defensible, since `Extract` is never called, but the fix is one line and removes deprecated packages.
4. **One test file guards the override.** It resolves `unzipper` from `exceljs`, as `exceljs` does.
   - Fix tripwire: the resolved version is 0.12.5 or later. It fails without the override.
   - Regression guard: `Parse({ forceStream: true })` streams the entries of a workbook that `exceljs` wrote, the same calls as `workbook-reader.js`.
   - Rejected: reading a workbook back with `exceljs`'s `WorkbookReader`. In 4.4.0 it fails at random, with "Cannot read properties of undefined (reading 'sheets')": 17 of 20 runs with `unzipper` 0.10.14 and 19 of 20 with 0.12.5 on the same small workbook. The race is in `exceljs`, and the app never uses that reader.

**Data shape, API contract and cross-stack wiring:** N/A, no application code changes. **Signal tracing:** N/A, no signal is introduced.

## Hazards

- `apps/web/package.json`: an override applies silently, even when the parent can't work with it. The test covers it.
- `apps/web/pnpm-lock.yaml`: it conflicts with any Dependabot pull request open on `apps/web` (#114, #115). Dependabot rebases its own.
- `apps/web/README.md`: its count of dependencies outside Dependabot's reach must match the list.
- `CHANGELOG.md`: no known hazard.

## Risks / Trade-offs

- [`exceljs` could use an `unzipper` API that 0.12 changed] → It only calls `Parse`, `entry.path`, the entry's stream and `autodrain`, which the new test exercises.
- [A future `pnpm install` could move `vite` back] → pnpm keeps the locked version, and CI installs with `--frozen-lockfile`.

## Migration Plan

Merge into `dev`, then check that GitHub closes the five alerts. Rollback: revert the commit.

## Open Questions

None.
