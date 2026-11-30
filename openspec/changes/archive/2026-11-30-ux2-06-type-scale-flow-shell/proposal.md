## Why

The UX audit of 2026-11-29 (item MB-05) counted ten text sizes on the start page alone, from 10 to
42 px, and asked for six: 12, 14, 16, 20, 28 and 42. The user extended it to the whole app, admin
and documentation included. `ux2-01-design-tokens` adds the scale (`config/typeScale.ts`), pins the
theme's variants to it and adds a guard test that only scans `config/` for now. This change brings
the flow's shell (the flow header, stepper, page head, sections, tables, the app header's brand mark
and the shared modals) onto the scale and turns the guard on for those paths. The rest of the app
follows in `ux2-07` to `ux2-11`.

## What Changes

- Every text and icon size literal under `components/page/flow/`, `components/reusable/Header/`,
  `components/reusable/Modals/` and `context/` is one of the six sizes. Off-scale values move to the
  nearest one with the batch's rounding rule (design.md, Decision 1).
- The guard test (`apps/web/src/config/typeScale.test.ts`) also reads the size inside a `font:`
  shorthand string (`"800 10px/1.05 …"`), not only `fontSize:` values, and its `SWEPT_PATHS`
  gains the four paths above.
- No component changes behaviour, markup or color: only sizes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interface-style`: adds "Text uses a six-size type scale", the app-wide rule the six sweep
  changes implement area by area.

## Impact

- Web only: 10 components and the guard test. No API, contract, i18n or dependency change.
- Visual: page titles go from 32 to 28 px on wide screens and from 26 to 28 px on phones; section
  titles from 18 to 20 px; table headers from 11.5 to 12 px; the stepper's stage names from 15 to
  14 px.

## Non-goals

- The PDF report built in the browser (`utils/report/styles.ts`). react-pdf draws it on A4 in
  points with its own scale, and its pagination is audit evidence that must not move. The auditor
  did not test the download either.
- Any other area of the app: `ux2-07` to `ux2-11`.
- Replacing the literals with `FONT_SIZE` tokens (design.md, Decision 2).
- Badges' uppercase and length (MB-36 belongs to `ux2-19-selection-styles-and-home`).
- `flow/NextStageBar.tsx` and `flow/FlowBottomBar.tsx`: `ux2-04` and `ux2-05` delete them.
