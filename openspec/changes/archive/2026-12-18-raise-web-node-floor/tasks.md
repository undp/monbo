## 1. Test

Files: apps/web/src/config/nodeEngines.test.ts

Groups 1, 2 and 3 are mutually disjoint. Mutant paths are relative to the repository root.

- [x] 1.1 New `src/config/nodeEngines.test.ts` (fix tripwire): read `apps/web/package.json`; for every name in `dependencies` and `devDependencies`, read `node_modules/<name>/package.json` with `fs` and, when it has `engines.node`, compute the minimum Node 24 it admits (rules in design.md). Assert each admits Node 24 and that the maximum is ≤ the web's floor (parsed from `>=24.x[.y]`). On failure, the message names the dependency and the version it needs. Done when it fails on the current tree (`>=24`, jsdom needs 24.15.0) and names `jsdom`
- [x] 1.2 Same file (regression guard): unit tests of the parser on the shapes in use: `>=14.0.0` → 24.0.0, `>= 22` → 24.0.0, `^22.22.2 || ^24.15.0 || >=26.0.0` → 24.15.0, `^22.12.0 || ^24.0.0 || >=26.0.0` → 24.0.0, `>=26` → doesn't admit 24, `24.x` → unknown shape (throws). Done when they pass

## 2. Floor

Files: apps/web/package.json

- [x] 2.1 `engines.node` becomes `>=24.15`. Done when 1.1 passes. Mutant: `falsify.mjs --file apps/web/package.json --find '"node": ">=24.15"' --replace '"node": ">=24"' --test apps/web/src/config/nodeEngines.test.ts` turns it red

## 3. Changelog

Files: CHANGELOG.md

- [x] 3.1 Under `[Unreleased]` → `### Changed`: "The web app requires Node 24.15 or later (`engines`), which jsdom 31 needs; a test fails when a direct dependency needs a newer Node 24 than the floor". Done when the entry is there
- [ ] 3.2 The web suite, `tsc --noEmit` and `pnpm run lint` pass (verifier, in CI)
