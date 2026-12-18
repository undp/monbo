## 1. Dependency

Files: apps/web/package.json, apps/web/pnpm-lock.yaml

- [x] 1.1 Upgrade `jsdom` to `^31.3.0` in `devDependencies` (`pnpm add -D jsdom@^31.3.0`). Done when the lockfile resolves jsdom 31.3.x, keeps every `libc:` line it had, and `pnpm install --frozen-lockfile` succeeds

## 2. Tests

Files: apps/web/src/config/focusRing.test.tsx, apps/web/src/components/page/documentation/MethodologyDocument.test.tsx, apps/web/src/components/page/territorialAnalysis/MapView.test.tsx

Groups 1, 2 and 3 are mutually disjoint. Mutant paths are relative to `apps/web`.

- [x] 2.1 `focusRing.test.tsx` (regression guard): `RING` becomes `3px solid rgb(13, 100, 160)`, so the 15 ring tests pass. Done when the file passes. Mutant: `--file src/config/focusRing.ts --find "3px solid var(" --replace "2px solid var(" --test src/config/focusRing.test.tsx` turns it red
- [x] 2.2 `focusRing.test.tsx` (regression guard): new test, a themed `Button` inside a `Box` with `sx={FOCUS_RING_ON_DARK}`, focused by keyboard (`focusByKeyboard`), has outline `3px solid rgb(255, 255, 255)` and offset `2px`. Done when it passes. Mutant: `--file src/config/focusRing.ts --find 'var(${FOCUS_RING_COLOR}, ${MONBO_COLORS.blue})' --replace '${MONBO_COLORS.blue}' --test src/config/focusRing.test.tsx` turns it red. If jsdom 31 doesn't resolve the inherited variable, stop with `PLAN CONFLICT:`
- [x] 2.3 `MethodologyDocument.test.tsx` (regression guard): expect `clip` to be `rect(0px 0px 0px 0px)`. Done when the file passes. Mutant: `--file src/components/page/documentation/LayerLimitsSection.tsx --find 'clip: "rect(0 0 0 0)",' --replace 'clip: "auto",' --test src/components/page/documentation/MethodologyDocument.test.tsx` turns it red
- [x] 2.4 `MapView.test.tsx` (regression guard): compare `rule.conditionText` with whitespace removed against `(min-width:0px)`. Done when the file passes. Mutant: `--file src/components/page/territorialAnalysis/MapView.tsx --find 'height: { xs: 360, md: "auto" },' --replace 'height: { xs: 320, md: "auto" },' --test src/components/page/territorialAnalysis/MapView.test.tsx` turns it red
- [ ] 2.5 The whole web suite, `tsc --noEmit` and `pnpm run lint` pass with jsdom 31

## 3. Changelog

Files: CHANGELOG.md

- [x] 3.1 Under `[Unreleased]`, add a `### Changed` section (after `### Security`) with: "Update `jsdom`, the web tests' DOM, to 31". Done when the entry is there
