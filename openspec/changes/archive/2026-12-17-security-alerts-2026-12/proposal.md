## Why

Five open Dependabot alerts in `apps/web/pnpm-lock.yaml` have no pull request, because Dependabot reports that it "cannot update" the package to a patched version: `vite` (critical), `cross-spawn` (one critical, two high) and `unzipper` (high). None is known to be reachable in Monbo, but they keep the alert list from being a useful signal.

## What Changes

- **`cross-spawn` 7.0.6 → 7.1.2**, lockfile only. `eslint` asks for `^7.0.6`. It closes GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh and GHSA-w3gc-668g-rf8f.
- **`vite` 8.3.4 → 8.3.8**, lockfile only. It is an automatically installed peer of `vitest`, which accepts `^8.0.0`. It closes GHSA-p4f5-76q4-ffq7.
- **`unzipper` 0.10.14 → 0.12.5**, through a scoped override `exceljs>unzipper`. `exceljs` 4.4.0, its latest release, asks for `^0.10.11`. It closes GHSA-2756-j7rr-9464.
- A test checks that `exceljs` loads a patched `unzipper` and that the calls `exceljs` makes to it still work, so losing the override or an incompatible version fails CI.
- `apps/web/README.md` documents the override and how to refresh an automatically installed peer.

## Non-goals

- The `glob` alert (GHSA-c6wh-w8c3-cv3g). Its only fix is a major that `archiver-utils` can't use, and the installed 7.2.3 doesn't contain the affected code. Dismissing it on GitHub is a separate decision.
- The open Dependabot pull requests, and any major upgrade.
- Replacing `exceljs`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `frontend-dependency-toolchain`: "Overrides only for transitive fixes" also covers an automatically installed peer, and requires an override outside the parent's range to be exercised by a test and documented.

## Impact

- `apps/web/package.json` (one override), `apps/web/pnpm-lock.yaml`, one new test, `apps/web/README.md` and `CHANGELOG.md`.
- No application code, API contract or environment variable changes. Merging deploys dev, like any change under `apps/`.
