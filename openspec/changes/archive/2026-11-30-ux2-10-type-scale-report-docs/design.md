## Context

The scale, the guard (including `font:` shorthands) and the rounding rule come from `ux2-01` and
`ux2-06` (Decision 1). This change sweeps `components/page/reportGeneration/` and
`components/page/documentation/`.

Sizes this change touches (opened in this run):

| File | Line | Today | After |
|---|---|---|---|
| `reportGeneration/ReportActions.tsx` | 92 (reason) | 13 | 14, only if the line still exists after `ux2-05` |
| `reportGeneration/ReportFarmList.tsx` | 153 | 12.5 | 12 |
| `reportGeneration/ReportPreviewPanel.tsx` | 113 | 13 | 14 |
| `reportGeneration/ReportPreviewPanel.tsx` | 147 (`DescriptionOutlinedIcon`) | `fontSize: 56` | `width: 56, height: 56` |
| `reportGeneration/ZipProgress.tsx` | 86 | 26 | 28 |
| `reportGeneration/ZipProgress.tsx` | 92 | 15 | 14 |
| `reportGeneration/ZipProgress.tsx` | 95 | 13.5 | 14 |
| `documentation/LayerTable.tsx` | 55, 91 (`font:`) | `700 11px/…` | `700 12px/…` |
| `documentation/DocumentationMarkdown.tsx` | 86 (`SECTION_HEADING`) | `{ xs: 24, md: 28 }` | 28 |
| `documentation/DocumentationMarkdown.tsx` | 120 (h3) | 19 | 20 |
| `documentation/DocumentationMarkdown.tsx` | 164 | 14.5 | 14 |
| `documentation/DocumentationMarkdown.tsx` | 242 | 15 | 14 |
| `documentation/MethodologyDocument.tsx` | 149 (h1) | `{ xs: 30, md: 38 }` | `{ xs: 28, md: 42 }` |
| `documentation/CategoryBlock.tsx` | 59 | 13 | 14 |
| `documentation/CountryTabs.tsx` | 59 | 15 | 14 |
| `documentation/LayerLimitsSection.tsx` | 90 | 15 | 14 |
| `documentation/LayerCell.tsx` | 24 | 12.5 | 12 |

These are already on the scale and need no edit:
- `ReportFarmList.tsx:103,147,273,297` (16, 14);
- `ReportPreviewPanel.tsx:102,154,173` (14);
- `DownloadFormatModal.tsx:66` (14);
- `ZipProgress.tsx:52` (20);
- `LayerTable.tsx:51` (14);
- `MethodologyDocument.tsx:108,135,156` (14, `12px`, 16);
- `CategoryBlock.tsx:69,75,88` (14);
- `LayerLimitsSection.tsx:95` (14).

## Goals / Non-Goals

**Goals:** the report page's UI and the methodology page are on the scale, and the guard covers them.

**Non-Goals:**
- The PDF report (`utils/report/**`). react-pdf uses its own A4 point scale (`utils/report/styles.ts`),
  and the PDF's pagination is audit evidence that must not move. `ux2-11`'s guard excludes
  `utils/report` explicitly.
- The report's footer and download (`ux2-05`) and the PDF's country name (`ux2-21`).

## Decisions

1. **The batch's rule applies with no exception.** 38 → 42 follows the "≥ 36 → 42" band, and 30 → 28
   follows "24–34 → 28" (`ux2-06`, Decision 1). The methodology h1 then matches the start page's: 42
   from md up, 28 on phones.
2. **Illustrations use width and height** (as `ux2-09`, Decision 2). `DescriptionOutlinedIcon` is a
   MUI `SvgIcon`, so `sx` width and height override its 1em size.
3. **The `font:` shorthands change only their size** (`LayerTable.tsx:55,91`). The weight, line
   height and family stay.
4. **Literals, not tokens** (as `ux2-06`, Decision 2).

API contract: N/A, styling only. Data shape: N/A. Cross-stack wiring: N/A. Signal tracing: N/A.
No marker, label, verdict or state is emitted for another stage.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `reportGeneration/ReportActions.tsx` | Iteration 1 rewrote it (653ead5) and `ux2-05` rewrites it again (the reason moves into `StepFooter`). The `:92` literal may no longer exist; then nothing to do. | 653ead5, #158, #149 |
| `reportGeneration/ReportFarmList.tsx` | Virtualized rows with a fixed `FARM_ROW_HEIGHT = 56` (`ReportFarmList.tsx:29`). A larger text could overflow a fixed row. Here 12.5 → 12 only shrinks. | 68938cd, #149 |
| `reportGeneration/ReportPreviewPanel.tsx` | Its height is tied to the footer (`PREVIEW_PANEL_HEIGHT`); a size change doesn't touch it. The empty-state icon must keep 56 px (Decision 2). | 653ead5, #149 |
| `reportGeneration/ZipProgress.tsx` | `position: fixed` card over the page. `ZipProgress.test.tsx` checks roles and text, not sizes. | #160, #149 |
| `documentation/DocumentationMarkdown.tsx` | Section headings grow on phones (24 → 28), and long Spanish headings may wrap one more line. | #161, #139 |
| `documentation/MethodologyDocument.tsx` | The h1 grows to 42 on desktop over the hero band. `MethodologyDocument.test.tsx` doesn't assert sizes (a grep for size assertions over every test file returns nothing). | #161, #139, #99 |
| `documentation/LayerTable.tsx` | Uppercase table headers (`:53-58`) and the phone layout's cell labels (`:89-94`) go 11 → 12 px through `font:`, which may widen narrow columns. | #144, #139 |
| `documentation/CategoryBlock.tsx`, `CountryTabs.tsx`, `LayerLimitsSection.tsx`, `LayerCell.tsx` | None known. | #144, #142, #139 |
| `config/typeScale.test.ts` | Its names are `ux2-01`'s. Adapt the edit. | `ux2-01` |

## Risks / Trade-offs

- [Risk] No layout in jsdom. → Mitigation: the manual check of group 4.
