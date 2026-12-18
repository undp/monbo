## Why

jsdom 31.3.0, the web tests' DOM since #297, declares `engines.node` `^22.22.2 || ^24.15.0 || >=26.0.0`, but `apps/web/package.json` accepts any Node 24 (`"node": ">=24"`, `apps/web/package.json:7`). On Node 24.0–24.14 the install only warns (engine-strict is off) and the tests may break in ways that are hard to trace back. CI and the Docker images take the latest 24.x, so only a developer machine can fall in that gap.

## What Changes

- Raise the web's `engines.node` from `>=24` to `>=24.15`.
- A test reads the `engines.node` of every direct dependency installed in `apps/web/node_modules` and fails when one needs a newer Node 24 than the web's floor, or excludes Node 24.
- The toolchain spec says that the floor covers every direct dependency's own Node requirement.
- A `CHANGELOG.md` entry.

## Non-goals

- Changing the Docker images (`node:24-alpine`) or CI (`node-version: 24`), which already run 24.15 or later.
- Turning on `engine-strict`.
- Transitive dependencies' `engines` (the direct ones are what the test can read reliably with pnpm's layout).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `frontend-dependency-toolchain`: "Node 24 LTS runtime baseline" adds that the `engines` floor is at least the newest Node 24 that a direct dependency requires.

## Impact

- `apps/web/package.json` (one line), one new test, `CHANGELOG.md`. `pnpm-lock.yaml` doesn't record `engines`, so it doesn't change.
- Developers on Node 24.0–24.14 (this machine has 24.11.1) get an engine warning at install until they update Node. No application code changes. Merging deploys dev.
