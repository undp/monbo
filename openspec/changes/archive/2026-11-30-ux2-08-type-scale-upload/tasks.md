Group 1 (the guard) and group 2 (the sweep) are disjoint in files. Run mutants from the
repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`. Each
`--find` literal is the code after this change. The guard's names are `ux2-01`'s. If they differ,
use the equivalent single-site edit and record it. Sizes come from design.md's table. No other line
changes.

## 1. The guard covers the upload step

Files: apps/web/src/config/typeScale.test.ts

- [x] 1.1 Fix tripwire, written first and observed red before group 2. Append
  `"components/page/uploadData"` to `SWEPT_PATHS`. Red pre-sweep: its failure lists, among others,
  `manualFarmStyles.ts:9 11.5` and `MethodButton.tsx:85 15`. Mutant (post-change):
  `--file apps/web/src/components/page/uploadData/manualFarm/manualFarmStyles.ts --find 'fontSize: 12,' --replace 'fontSize: 11.5,' --test apps/web/src/config/typeScale.test.ts`.

## 2. Sweep the upload step

Files: apps/web/src/components/page/uploadData/HowToSteps.tsx, apps/web/src/components/page/uploadData/MethodButton.tsx, apps/web/src/components/page/uploadData/DrawArea.tsx, apps/web/src/components/page/uploadData/GeoFileFieldsHelp.tsx, apps/web/src/components/page/uploadData/manualFarm/HowToDraw.tsx, apps/web/src/components/page/uploadData/manualFarm/CoordinatesInput.tsx, apps/web/src/components/page/uploadData/manualFarm/manualFarmStyles.ts, apps/web/src/components/page/uploadData/manualFarm/DrawingToolbar.tsx, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx, apps/web/src/components/page/uploadData/manualFarm/DrawingCoordinates.tsx

- [x] 2.1 `HowToSteps.tsx:65` 18 → 20. `MethodButton.tsx:85` 15 → 14 and `:96` 12.5 → 12.
- [x] 2.2 `DrawArea.tsx:68` 13 → 14 and `:74` 18 → 20.
- [x] 2.3 `GeoFileFieldsHelp.tsx:17` 13.5 → 14 and `:18` 13 → 14.
- [x] 2.4 `manualFarm/HowToDraw.tsx:85` 18 → 20. `manualFarm/CoordinatesInput.tsx:113` 12.5 → 12.
  `manualFarm/manualFarmStyles.ts:9` 11.5 → 12.
- [x] 2.5 `manualFarm/DrawingToolbar.tsx:43` 13.5 → 14, and `:79`, `:83` 18 → 20.
- [x] 2.6 `manualFarm/ManualFarmModal.tsx:206` 13.5 → 14, `:213` 18 → 20 and `:283` 13 → 14.
  `manualFarm/DrawingCoordinates.tsx:34` and `:125` 12.5 → 12.
- [x] 2.7 If any other file under `components/page/uploadData/` still fails the guard (code added by
  `ux2-03`), move its values with `ux2-06` Decision 1's rule and list each one in your report.
- [x] 2.8 Regression guard, observed green: `FarmRowsTable.test.tsx`, `FarmsUploadStep.test.tsx`,
  `manualFarm/ManualFarmModal.test.tsx`, `manualFarm/ManualFarmModalForm.test.ts` and
  `useUploadSources.test.tsx` stay green unchanged. None asserts a size. Mutant (it proves the guard
  catches the toolbar):
  `--file apps/web/src/components/page/uploadData/manualFarm/DrawingToolbar.tsx --find 'padding: "0 12px", fontSize: 14' --replace 'padding: "0 12px", fontSize: 13.5' --test apps/web/src/config/typeScale.test.ts`.

## 3. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 3.1 jsdom has no layout. After the commit, the orchestrator opens
  `/polygons-validation/upload-data` with `pnpm dev`, at 1366×768 and 390×844. It checks the method
  cards, the how-to steps, the draw area and the manual drawing modal (its toolbar, side panel
  labels and footer hint): no new overflow or clipped label. It records the result in the PR. The
  coder ticks this once the hand-off is in its report. A failure comes back as a review-round fix.

## 4. Check

Files: (none expected)

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.
- [x] 4.2 `openspec validate ux2-08-type-scale-upload --strict` passes.
