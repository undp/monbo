Group 1 (the guard) is disjoint from groups 2 and 3 (the sweep, split by page), and 2 and 3 are
disjoint from each other. Run mutants from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`. Each
`--find` literal is the code after this change. The guard's names are `ux2-01`'s. If they differ,
use the equivalent single-site edit and record it. Sizes come from design.md's table. No other line
changes. Never edit `apps/web/src/utils/report/**`.

## 1. The guard covers the report page and the methodology page

Files: apps/web/src/config/typeScale.test.ts

- [x] 1.1 Fix tripwire, written first and observed red before groups 2 and 3. Append
  `"components/page/reportGeneration"` and `"components/page/documentation"` to `SWEPT_PATHS`. Red
  pre-sweep: its failure lists, among others, `ReportPreviewPanel.tsx:147 56`,
  `MethodologyDocument.tsx:149 38` and `LayerTable.tsx:55 11`. Mutant (post-change):
  `--file apps/web/src/components/page/documentation/MethodologyDocument.tsx --find 'fontSize: { xs: 28, md: 42 },' --replace 'fontSize: { xs: 30, md: 38 },' --test apps/web/src/config/typeScale.test.ts`.

## 2. Sweep the report page

Files: apps/web/src/components/page/reportGeneration/ReportActions.tsx, apps/web/src/components/page/reportGeneration/ReportFarmList.tsx, apps/web/src/components/page/reportGeneration/ReportPreviewPanel.tsx, apps/web/src/components/page/reportGeneration/ZipProgress.tsx

- [x] 2.1 `ReportActions.tsx:92` 13 → 14, if the line still exists after `ux2-05` (otherwise say so
  in your report). `ReportFarmList.tsx:153` 12.5 → 12.
- [x] 2.2 `ReportPreviewPanel.tsx:113` 13 → 14. `:147`
  `<DescriptionOutlinedIcon sx={{ fontSize: 56, … }}` → `sx={{ width: 56, height: 56, … }}`, keeping
  its color (Decision 2).
- [x] 2.3 `ZipProgress.tsx:86` 26 → 28, `:92` 15 → 14, and `:95` 13.5 → 14.
- [x] 2.4 Regression guard, observed green: `ReportPageContent.test.tsx`,
  `DownloadFormatModal.test.tsx` and `ZipProgress.test.tsx` stay green unchanged. Mutant (the guard
  catches the illustration if it returns to `fontSize`):
  `--file apps/web/src/components/page/reportGeneration/ReportPreviewPanel.tsx --find 'width: 56, height: 56' --replace 'fontSize: 56' --test apps/web/src/config/typeScale.test.ts`.

## 3. Sweep the methodology page

Files: apps/web/src/components/page/documentation/LayerTable.tsx, apps/web/src/components/page/documentation/DocumentationMarkdown.tsx, apps/web/src/components/page/documentation/MethodologyDocument.tsx, apps/web/src/components/page/documentation/CategoryBlock.tsx, apps/web/src/components/page/documentation/CountryTabs.tsx, apps/web/src/components/page/documentation/LayerLimitsSection.tsx, apps/web/src/components/page/documentation/LayerCell.tsx

- [x] 3.1 `LayerTable.tsx:55` and `:91` `font: "700 11px/…"` → `"700 12px/…"`.
- [x] 3.2 `DocumentationMarkdown.tsx`:
  - `:86` `{ xs: 24, md: 28 }` → `28`;
  - `:120` 19 → 20;
  - `:164` 14.5 → 14;
  - `:242` 15 → 14.
- [x] 3.3 `MethodologyDocument.tsx:149` `{ xs: 30, md: 38 }` → `{ xs: 28, md: 42 }`.
- [x] 3.4 `CategoryBlock.tsx:59` 13 → 14. `CountryTabs.tsx:59` 15 → 14. `LayerLimitsSection.tsx:90`
  15 → 14. `LayerCell.tsx:24` 12.5 → 12.
- [x] 3.5 Regression guard, observed green: `MethodologyDocument.test.tsx` stays green unchanged.
  Mutant (the guard catches the layer cell's detail text):
  `--file apps/web/src/components/page/documentation/LayerCell.tsx --find 'fontSize: 12,' --replace 'fontSize: 12.5,' --test apps/web/src/config/typeScale.test.ts`.

## 4. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 4.1 jsdom has no layout. After the commit, the orchestrator opens with `pnpm dev`, at 1366×768
  and 390×844:
  - `/report-generation`: the sidebar rows, the preview's empty state with a 56 px icon, and a large
    report's ZIP progress card;
  - `/documentation`: the title, the section headings, the country tabs and the layer table's
    headers, with no clipped column.

  It also confirms that a downloaded PDF looks as before. It records the result in the PR. The coder
  ticks this once the hand-off is in its report. A failure comes back as a review-round fix.

## 5. Check

Files: (none expected)

- [ ] 5.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.
- [x] 5.2 `git diff --stat -- apps/web/src/utils/report` is empty.
- [x] 5.3 `openspec validate ux2-10-type-scale-report-docs --strict` passes.
