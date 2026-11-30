Group 1 (the guard) and group 2 (the sweep) are disjoint in files. Run mutants from the
repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`. Each
`--find` literal is the code after this change. The guard's names are `ux2-01`'s. If they differ,
use the equivalent single-site edit and record it. Sizes come from design.md's table. No other line
changes. Never edit `apps/web/src/utils/report/**`.

## 1. The guard covers the whole web source

Files: apps/web/src/config/typeScale.test.ts

- [x] 1.1 Fix tripwire, written first and observed red before group 2. Replace `SWEPT_PATHS` with
  `["."]` (all of `apps/web/src`) and add `EXCLUDED = ["utils/report", "test"]`, which the scanner skips
  (Decision 2). Red pre-sweep: its failure lists, among others, `AdminUsagePageContent.tsx:312 38`
  and `RasterSteps.tsx:86 11`. Mutant (post-change):
  `--file apps/web/src/components/page/admin/AdminUsagePageContent.tsx --find 'fontSize: 42,' --replace 'fontSize: 38,' --test apps/web/src/config/typeScale.test.ts`.
- [x] 1.2 Regression guard that pins the PDF exclusion, observed green after group 2. With
  `EXCLUDED` in place the test passes, although `utils/report/styles.ts` holds off-scale point
  sizes. Mutant:
  `--file apps/web/src/config/typeScale.test.ts --find '"utils/report"' --replace '"utils/report-x"' --test apps/web/src/config/typeScale.test.ts`.
- [x] 1.3 Fix tripwire for new folders. A unit case runs the scanner over a fixture string, not a
  file. It passes it a virtual path `hooks/useX.ts` with `fontSize: 15` and expects one offender,
  which proves the whole-src scope isn't limited to known folders. If `ux2-01`'s scanner can't take
  a path plus a string, add the smallest helper that does and use it from the main case too. Mutant
  (post-change, single site in the test's fixture):
  `--file apps/web/src/config/typeScale.test.ts --find 'fontSize: 15' --replace 'fontSize: 14' --test apps/web/src/config/typeScale.test.ts`.

## 2. Sweep the admin

Files: apps/web/src/components/page/admin/AdminLoginPageContent.tsx, apps/web/src/components/page/admin/AdminLayersPageContent.tsx, apps/web/src/components/page/admin/CategoryCard.tsx, apps/web/src/components/page/admin/AdminPageContainer.tsx, apps/web/src/components/page/admin/AdminSidebar.tsx, apps/web/src/components/page/admin/CategoryForm.tsx, apps/web/src/components/page/admin/LayerTextsExampleModal.tsx, apps/web/src/components/page/admin/RasterUploadSection.tsx, apps/web/src/components/page/admin/RasterSteps.tsx, apps/web/src/components/page/admin/RasterDropZone.tsx, apps/web/src/components/page/admin/rasterStyles.ts, apps/web/src/components/page/admin/AdminUsagePageContent.tsx

- [x] 2.1 `AdminLoginPageContent.tsx:111` 26 → 28 and `:122` 14.5 → 14.
- [x] 2.2 `AdminLayersPageContent.tsx:59` 12.5 → 12, `:244` 13 → 14, `:302` 13.5 → 14, and `:307`
  18 → 20.
- [x] 2.3 `CategoryCard.tsx:106` 19 → 20, `:114` and `:160` 13 → 14, and `:124` 15 → 14.
- [x] 2.4 `AdminPageContainer.tsx:81` 18 → 20. `AdminSidebar.tsx:28` 15 → 14 and `:89` 17 → 16.
  `CategoryForm.tsx:221` 18 → 20.
- [x] 2.5 `LayerTextsExampleModal.tsx:78` 13 → 14. `RasterUploadSection.tsx:468` and `:778` 15 → 14,
  `:683` 11 → 12, and `:704` 13 → 14.
- [x] 2.6 `RasterSteps.tsx:81` 18 → 20, `:86` 11 → 12, `:96` 15 → 14, and `:105` 13 → 14.
  `RasterDropZone.tsx:59` 18 → 20 and `:68` 13 → 14. `rasterStyles.ts:8` 15 → 14.
  `AdminUsagePageContent.tsx:260` 18 → 20, `:270` 13.5 → 14, and `:312` 38 → 42.
- [x] 2.7 If the whole-src guard still fails anywhere outside `utils/report` (code added earlier in
  this batch), move each value with `ux2-06` Decision 1's rule and list it in your report.
- [x] 2.8 Regression guard, observed green: every `components/page/admin/*.test.ts(x)` stays green
  unchanged. None asserts a size. Mutant (the guard catches the raster button style):
  `--file apps/web/src/components/page/admin/rasterStyles.ts --find 'fontSize: 14,' --replace 'fontSize: 15,' --test apps/web/src/config/typeScale.test.ts`.

## 3. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 3.1 jsdom has no layout. After the commit, the orchestrator signs in to `/admin` with
  `pnpm dev` (with `ADMIN_SESSION_SECRET` and a country passkey) at 1366×768. It opens the layers
  list, a category card, the raster upload steps, the categories form and `/admin/usage`, and checks
  for no clipped badge or label. It records the result in the PR. The coder ticks this once the
  hand-off is in its report. A failure comes back as a review-round fix.

## 4. Check

Files: (none expected)

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.
- [x] 4.2 `git diff --stat -- apps/web/src/utils/report` is empty.
- [x] 4.3 `openspec validate ux2-11-type-scale-admin --strict` passes.
