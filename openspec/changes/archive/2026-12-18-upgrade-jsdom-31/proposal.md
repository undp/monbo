## Why

Dependabot's #114 (jsdom 30.1.3 → 31) fails 17 web tests, so it can't be merged as is. None of the failures is an application bug: jsdom 31 computes CSS closer to a browser, and three test files assert how jsdom 30 serialized it. Staying on 30 leaves the suite on an old DOM and keeps the Dependabot PR open.

## What Changes

- Upgrade `jsdom` (dev dependency of `apps/web`) from `^30.1.3` to `^31.3.0`.
- Update the three tests to what jsdom 31 computes, which is also what a browser computes:
  - `src/config/focusRing.test.tsx` (15 tests): the computed `outline` now resolves `var(--monbo-focus-ring, #0d64a0)` to `rgb(13, 100, 160)`.
  - `src/components/page/documentation/MethodologyDocument.test.tsx` (1 test): the computed `clip` is now `rect(0px 0px 0px 0px)`.
  - `src/components/page/territorialAnalysis/MapView.test.tsx` (1 test): a media rule's `conditionText` is now `(min-width: 0px)`, with a space.
- Since jsdom now resolves CSS variables, add a test that the ring is white on a dark surface (`FOCUS_RING_ON_DARK`), which jsdom 30 couldn't check.
- A `CHANGELOG.md` entry.

## Non-goals

- Any change to the application's styles or components.
- i18next 27 (change `upgrade-i18next-27`, same PR).
- Other test-tooling upgrades (Vitest, Testing Library).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `frontend-unit-tests`: adds "The keyboard focus ring's colour is covered", which checks the resolved ring colour, blue by default and white on a dark surface.

## Impact

- `apps/web/package.json`, `apps/web/pnpm-lock.yaml`, three test files and `CHANGELOG.md`.
- Tests only: no application code, API contract or environment variable changes. Merging deploys dev, like any change under `apps/`.
