No new test: this change removes the override and its test, and leaves only development tools updated. The existing suite runs on `vite`, the lint runs on `cross-spawn`, and the required web check runs both plus the build.

## 1. Dependencies

Files: apps/web/package.json, apps/web/pnpm-lock.yaml, apps/web/src/utils/exceljsOverrides.test.ts

- [x] 1.1 Remove the `exceljs>unzipper` override and `exceljsOverrides.test.ts`. Done when `package.json` equals `dev`'s
- [x] 1.2 Regenerate the lockfile from `dev`'s. Done when its diff against `dev` holds only `vite` 8.3.8 and `cross-spawn` 7.1.2, and the frozen install succeeds

## 2. Docs and alert

Files: apps/web/README.md, CHANGELOG.md

- [x] 2.1 Say in `apps/web/README.md` why `unzipper` isn't overridden, and correct the changelog entry
- [x] 2.2 Dismiss the `unzipper` alert (283) in GitHub as `vulnerable_code_not_used`, with the reason
