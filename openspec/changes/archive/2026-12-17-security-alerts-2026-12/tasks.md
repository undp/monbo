## 1. Dependencies

Files: apps/web/package.json, apps/web/pnpm-lock.yaml

- [x] 1.1 Refresh `cross-spawn` to 7.1.1 or later in the lockfile. Done when the lockfile holds no `cross-spawn` below 7.1.1 and `package.json` is unchanged
- [x] 1.2 Refresh `vite` to 8.3.7 or later in the lockfile. Done when the lockfile holds no `vite` below 8.3.7 and `package.json` doesn't declare it
- [x] 1.3 Add the override `"exceljs>unzipper": "^0.12.5"`. Done when the lockfile holds only `unzipper` 0.12.5 or later, without `fstream`, and `pnpm install --frozen-lockfile` succeeds

## 2. Tests

Files: apps/web/src/utils/exceljsOverrides.test.ts

- [x] 2.1 Test (fix tripwire): `exceljs` loads `unzipper` 0.12.5 or later. Done when it fails with the override removed and the lockfile re-resolved, and passes with it. `falsify.mjs` doesn't apply, because the guarded value is an installed package
- [x] 2.2 Test (regression guard): `Parse({ forceStream: true })` streams the entries of a workbook written by `exceljs`. Done when it passes in repeated runs

## 3. Docs

Files: apps/web/README.md, CHANGELOG.md

- [x] 3.1 Document the `unzipper` override and the refresh of an automatically installed peer in `apps/web/README.md`, "Outside Dependabot's reach". Done when the section's count matches its list and each override says when to remove it
- [x] 3.2 Add a Security entry under `[Unreleased]` in `CHANGELOG.md`
