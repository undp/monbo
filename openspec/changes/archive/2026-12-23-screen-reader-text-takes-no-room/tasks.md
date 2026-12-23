## 1. One screen-reader-only style

Files: apps/web/src/components/page/flow/flowStyles.ts, apps/web/src/components/page/reportGeneration/ReportPreviewPanel.tsx, apps/web/src/components/page/uploadData/FarmRowsTable.tsx, apps/web/src/components/page/documentation/LayerLimitsSection.tsx, apps/web/src/components/page/admin/AdminLayersPageContent.tsx

- [x] 1.1 In `flowStyles.ts`, write `VISUALLY_HIDDEN`'s `margin`, `width` and `height` as `"-1px"`, `"1px"` and `"1px"`, and say in its comment why they are strings (MUI reads a number up to 1 as a fraction, and `margin` as theme spacing). Keep `top: 0`, `left: 0`, `overflow`, `clip` and `whiteSpace`.
- [x] 1.2 `ReportPreviewPanel.tsx`: delete the local `VISUALLY_HIDDEN` (and its comment) and import the shared one; the status region keeps `role="status"` and `data-testid="stale-announcer"`.
- [x] 1.3 `FarmRowsTable.tsx` and `AdminLayersPageContent.tsx`: delete the local `VISUALLY_HIDDEN` and import the shared one from `@/components/page/flow/flowStyles`.
- [x] 1.4 `LayerLimitsSection.tsx`: delete `SR_ONLY` and use the shared `VISUALLY_HIDDEN`.

Done when `grep -rn 'clip: "rect(0 0 0 0)"' apps/web/src` lists only `flowStyles.ts`.

## 2. Tests

Files: apps/web/src/components/page/flow/flowStyles.test.ts, apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx

Groups 1 and 2 are disjoint.

- [x] 2.1 **Fix tripwire** in `flowStyles.test.ts`: a `Box` with `sx={VISUALLY_HIDDEN}`, rendered in the app's theme, has the computed `width` `1px`, `height` `1px` and `margin` `-1px`. Red before 1.1 (`100%`, `100%`, `-8px`).
  Mutant: `falsify.mjs --file apps/web/src/components/page/flow/flowStyles.ts --find 'width: "1px",' --replace 'width: 1,' --test apps/web/src/components/page/flow/flowStyles.test.ts`
- [x] 2.2 **Fix tripwire** in `flowStyles.test.ts`: no source file under `src` (through `sourceFiles(SRC)`, as `config/focusRing.test.tsx` does) but `components/page/flow/flowStyles.ts` contains `clip: "rect(0 0 0 0)"`. Red before group 1 (four copies listed).
  Mutant: `falsify.mjs --file apps/web/src/components/page/reportGeneration/ReportPreviewPanel.tsx --find 'sx={VISUALLY_HIDDEN}' --replace 'sx={{ ...VISUALLY_HIDDEN, clip: "rect(0 0 0 0)" }}' --test apps/web/src/components/page/flow/flowStyles.test.ts`
- [x] 2.3 **Fix tripwire** in `ReportPageContent.test.tsx`, in the layer that broke: with the viewport at 375 px (`stubViewportWidth`, `src/test/viewport.ts`), the stale announcer's computed `width` and `height` are `1px`, and it still announces "La vista previa no refleja los últimos cambios." after a layer is unticked. Red before 1.1/1.2 (`100%`).
  Mutant: `falsify.mjs --file apps/web/src/components/page/flow/flowStyles.ts --find 'height: "1px",' --replace 'height: 1,' --test apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx`
- [x] 2.4 The existing tests that read the hidden style stay green unchanged: `FlowStepper.test.tsx`, `MethodButton.test.tsx`, `MethodologyDocument.test.tsx`, `FarmRowsTable` and admin tests (`pnpm exec vitest run` on those files and on the two above), plus `config/typeScale.test.ts` and `config/focusRing.test.tsx`.

## 3. Checks

- [x] 3.1 From `apps/web`: `pnpm exec tsc --noEmit` and `pnpm run lint` are clean for the touched files.
- [ ] 3.2 Manual, not automatable in jsdom (it has no layout): at 375 px on `/report-generation` with analysis results, `document.documentElement.scrollWidth` is 375 and no element's right edge passes 375. The orchestrator measured 392 before the fix with a headless Chromium script; it re-runs it after the commit.
