## 1. Stepper in one row on a phone

Globs: apps/web/src/components/page/flow/FlowStepper.tsx, apps/web/src/components/page/flow/FlowStepper.test.tsx, apps/web/src/components/page/flow/flowStyles.ts, apps/web/src/components/page/landing/StepCard.tsx

- [x] 1.1 Export `VISUALLY_HIDDEN` from `flowStyles.ts` (declarations of `StepCard.tsx:204-212`) and use it in `StepCard.tsx`.
- [x] 1.2 In `FlowStepper`, below `sm` (responsive `sx` only, no hook): `ol` in one row; every non-current stage's text span and the current stage's state line visually hidden with `VISUALLY_HIDDEN`; `sm`–`md` unchanged.
- [x] 1.3 Test `FlowStepper.test.tsx` (regression guard): on stage 2 with stage 1 done, the button for stage 1 has the accessible name "Validación Completada" (or the name containing both) and the current stage's name "Análisis territorial" is rendered. Minimal mutant: in `FlowStepper.tsx` replace the hidden span with `display: "none"` (`--find "...VISUALLY_HIDDEN" --replace "display: \"none\""`, adjusted to the written line) must turn the name assertion red.
- [ ] 1.4 Manual (jsdom has no layout): at 375×812 the stepper is one row, at most 72 px tall, with no horizontal scroll. Record in the PR.

## 2. Two-row step footer

Globs: apps/web/src/components/page/flow/StepFooter.tsx, apps/web/src/components/page/flow/StepFooter.test.tsx, apps/web/src/components/page/reportGeneration/ReportActions.tsx, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 2.1 `StepFooterAction` gains `shortLabel?: string`. Below `sm` (`useMediaQuery(theme.breakpoints.down("sm"))`): the counters are not rendered when `reason` is set; actions get `whiteSpace: "nowrap"`; an action with `shortLabel` shows it instead of `label`.
- [x] 2.2 `ReportActions` passes `shortLabel: t("reportGeneration:actions.updatePreviewShort")`; add `"updatePreviewShort": "Actualizar"` / `"Update"` next to `updatePreview` in both locales.
- [x] 2.3 Tests in `StepFooter.test.tsx` with `stubViewportWidth` from `src/test/viewport.ts` (created by `mobile-header-language-in-menu`):
  - fix tripwire, red before 2.1: at 375 px with `reason` and `counters`, the counters are absent, the reason is present and the filled button's `aria-describedby` points at it. Mutant: `--find "isPhone && reason" --replace "false && reason"` (adjusted to the written condition).
  - fix tripwire: at 375 px an action with `shortLabel: "Actualizar"` and `label: "Actualizar vista previa"` is named "Actualizar"; at 1440 px it is named "Actualizar vista previa". Mutant: `--find "isPhone && action.shortLabel" --replace "false && action.shortLabel"`.
  - regression guard: at 1440 px counters and reason both render. Mutant: drop the `isPhone` check (`--find "isPhone && reason" --replace "reason"`).

## 3. Methods grid on a phone

Globs: apps/web/src/components/page/uploadData/FarmsUploadStep.tsx, apps/web/src/components/page/uploadData/MethodButton.tsx, apps/web/src/components/page/uploadData/MethodButton.test.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx

- [x] 3.1 `FarmsUploadStep` method grid: `xs: "repeat(2, minmax(0, 1fr))"`; pass `compact={isPhone}` to each `MethodButton`.
- [x] 3.2 `MethodButton` `compact`: description span with `VISUALLY_HIDDEN`; loaded pill static under the title.
- [x] 3.3 Test `MethodButton.test.tsx` (regression guard): with `compact`, the radio's accessible name still contains its description. Mutant: render the description only when not compact (`--find "{description}" --replace "{compact ? null : description}"`).
- [x] 3.4 Test `MethodButton.test.tsx` (fix tripwire): with `compact` and `loaded={5}`, the pill "5 cargadas" is rendered after the title in DOM order and its style is not `position: absolute`. Mutant: `--find "position: compact ? \"static\" : \"absolute\"" --replace "position: \"absolute\""` (adjusted).
- [x] 3.5 Keep the existing phone-order tests in `FarmsUploadStep.test.tsx` green (drawing first below 600 px).

## 4. Scrollable validation tabs

Globs: apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx

- [x] 4.1 `Tabs` with `variant="scrollable"`, `scrollButtons="auto"`, `allowScrollButtonsMobile`.
- [x] 4.2 Test (fix tripwire): the tab list root has MUI's scrollable class (`.MuiTabs-scrollableX` on the scroller). Mutant: `--find "variant=\"scrollable\"" --replace "variant=\"standard\""`.
- [ ] 4.3 Manual: at 375 px with `?status=error` the third tab is visible and the page has no horizontal scroll.
