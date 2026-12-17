## Why

`security-alerts-2026-12` raised `unzipper` to 0.12.5 with the override `exceljs>unzipper`, and that breaks `next build`: "Module not found: Can't resolve '@aws-sdk/client-s3'" (`unzipper/lib/Open/index.js:98`). Its design assumed that `unzipper` never reaches the app's build. In fact the server side of the pages bundles `exceljs`'s Node entry, which requires `unzipper`.

## What Changes

- Remove the `exceljs>unzipper` override and its test. `unzipper` stays at 0.10.14, as before.
- Dismiss its alert (GHSA-2756-j7rr-9464) as `vulnerable_code_not_used`: the flaw is in `Extract`, which `exceljs` never calls.
- Keep the `vite` and `cross-spawn` updates. The lockfile changes nothing else.
- `apps/web/README.md` says why not to override `unzipper`.

## Non-goals

- Loading `exceljs`'s browser build on the server, which would also fix the build. It changes how the app loads `exceljs` to close an alert that isn't reachable.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `frontend-dependency-toolchain`: an override must also keep the production build working; otherwise it is dropped and the alert dismissed.

## Impact

- `apps/web/package.json` ends unchanged from `dev`. `apps/web/pnpm-lock.yaml`, `apps/web/README.md` and `CHANGELOG.md` change.
