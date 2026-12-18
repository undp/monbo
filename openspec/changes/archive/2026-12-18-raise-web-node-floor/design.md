## Context

`apps/web/package.json:7` declares `"node": ">=24"`. Of the direct dependencies, two narrow Node 24 (read from each installed `package.json`): jsdom 31.3.0 `^22.22.2 || ^24.15.0 || >=26.0.0` and vitest 5.1.2 `^22.12.0 || ^24.0.0 || >=26.0.0`. The rest use `>=N` with N ≤ 22. The Dockerfiles use `node:24-alpine` (`apps/web/Dockerfile.prod:2`, `:25`, `apps/web/Dockerfile.dev:1`) and CI `node-version: 24` (`.github/workflows/ci.yml:165`), both resolving to the newest 24.x.

## Goals / Non-Goals

**Goals:** a floor that matches what the dependencies need, kept true by a test when Dependabot raises a dependency's requirement.

**Non-Goals:** images, CI, `engine-strict`, transitive dependencies.

## Decisions

- **Floor `>=24.15`**, not `>=24.15.0` (same meaning, shorter, matches the existing style `>=24`). Alternative rejected: `^24.15.0`, which would refuse Node 26 and differs from today's open-ended floor.
- **The test parses `engines.node` without a library.** `semver` isn't a direct dependency, and the shapes in use are few: alternatives joined by `||`, each `^M.m.p`, `>=M[.m[.p]]` or `>= M`. For each dependency, the minimum Node 24 it admits is: `^24.m.p` → `24.m.p`; `>=M…` with M < 24 → `24.0.0`; `>=24.m.p` → `24.m.p`; anything else doesn't admit 24. A dependency with no alternative admitting 24 fails the test; an unknown shape fails it too, naming the dependency, so a new shape is handled on purpose rather than skipped. Alternative rejected: adding `semver` as a dev dependency for one test.
- **Read installed packages with `fs`** at `node_modules/<name>/package.json` (pnpm links each direct dependency there), not `require`, which some packages' `exports` block.

## Hazards

- `apps/web/package.json`: Dependabot rewrites version ranges only; `engines` is safe from it. A pnpm re-resolve isn't needed (engines aren't in the lockfile).
- `apps/web/src/config/nodeEngines.test.ts` (new): a dependency without `engines` is skipped; a missing `node_modules/<name>` (not installed) must fail loudly, since CI always installs.
- `CHANGELOG.md`: entries under `[Unreleased]` → `### Changed`, which exists.

## Signal tracing

N/A: no signal.

## Data shape, API contract, cross-stack wiring

N/A: package metadata and a test.

## Risks / Trade-offs

- [A future dependency uses a range shape the parser doesn't know, e.g. `24.x`] → the test fails and names it; extend the parser then.
