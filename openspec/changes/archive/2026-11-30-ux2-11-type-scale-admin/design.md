## Context

The scale, the guard (with `font:` shorthands) and the rounding rule come from `ux2-01` and `ux2-06`
(Decision 1). After `ux2-10`, the guard's `SWEPT_PATHS` covers:
- `config`, `context`;
- `components/page/flow`, `components/reusable`;
- `components/page/landing`, `components/page/uploadData`;
- `components/page/polygonsValidation`, `components/page/territorialAnalysis`;
- `components/page/reportGeneration`, `components/page/documentation`.

Only `components/page/admin` is left. Outside those paths, nothing in `apps/web/src` sets a size
except `utils/report/**` (a grep over `*.ts`/`*.tsx`, tests excluded, run in this planning run).

Sizes this change touches (opened in this run):

| File | Line | Today | After |
|---|---|---|---|
| `admin/AdminLoginPageContent.tsx` | 111 | 26 | 28 |
| `admin/AdminLoginPageContent.tsx` | 122 | 14.5 | 14 |
| `admin/AdminLayersPageContent.tsx` | 59 | 12.5 | 12 |
| `admin/AdminLayersPageContent.tsx` | 244 | 13 | 14 |
| `admin/AdminLayersPageContent.tsx` | 302 | 13.5 | 14 |
| `admin/AdminLayersPageContent.tsx` | 307 (icon) | 18 | 20 |
| `admin/CategoryCard.tsx` | 106 | 19 | 20 |
| `admin/CategoryCard.tsx` | 114, 160 | 13 | 14 |
| `admin/CategoryCard.tsx` | 124 | 15 | 14 |
| `admin/AdminPageContainer.tsx` | 81 (icon) | 18 | 20 |
| `admin/AdminSidebar.tsx` | 28 | 15 | 14 |
| `admin/AdminSidebar.tsx` | 89 | 17 | 16 |
| `admin/CategoryForm.tsx` | 221 (icon) | 18 | 20 |
| `admin/LayerTextsExampleModal.tsx` | 78 | 13 | 14 |
| `admin/RasterUploadSection.tsx` | 468, 778 | 15 | 14 |
| `admin/RasterUploadSection.tsx` | 683 | 11 | 12 |
| `admin/RasterUploadSection.tsx` | 704 | 13 | 14 |
| `admin/RasterSteps.tsx` | 81 (icon) | 18 | 20 |
| `admin/RasterSteps.tsx` | 86 | 11 | 12 |
| `admin/RasterSteps.tsx` | 96 | 15 | 14 |
| `admin/RasterSteps.tsx` | 105 | 13 | 14 |
| `admin/RasterDropZone.tsx` | 59 | 18 | 20 |
| `admin/RasterDropZone.tsx` | 68 | 13 | 14 |
| `admin/rasterStyles.ts` | 8 (`rasterButtonSx`) | 15 | 14 |
| `admin/AdminUsagePageContent.tsx` | 260 (h2) | 18 | 20 |
| `admin/AdminUsagePageContent.tsx` | 270 | 13.5 | 14 |
| `admin/AdminUsagePageContent.tsx` | 312 (count) | 38 | 42 |

These are already on the scale and need no edit:
- `CategoryPreview.tsx:116` (14);
- `CategoryCard.tsx:128,164,184` (14);
- `AdminPageContainer.tsx:74` (14);
- `AdminSidebar.tsx:78` (14);
- `CategoryForm.tsx:421` (14);
- `LayerTextsExampleModal.tsx:87` (14 and the nested `"& h3"` 16);
- `RasterUploadSection.tsx:530,610,695,740,745,749,781,798` (20, 16, 16, 14, 20, 20, 14, 14);
- `RasterSteps.tsx:69` (14);
- `RasterDropZone.tsx:62` (14).

## Goals / Non-Goals

**Goals:**
- The admin is on the scale.
- The guard covers all of `apps/web/src` except `utils/report` and tests, so later code can't drift.

**Non-Goals:**
- The PDF report (`utils/report/**`): react-pdf's own A4 point scale, and its pagination is audit
  evidence.
- Admin behaviour or copy.

## Decisions

1. **The batch's rule applies with no exception.** 38 → 42 follows the "≥ 36 → 42" band (`ux2-06`,
   Decision 1).
2. **The guard flips from an allow-list to a deny-list.** `SWEPT_PATHS` becomes `["."]`, the whole
   src, and an `EXCLUDED` list (`["utils/report", "test"]`) is skipped: the PDF report, and `src/test/`, whose helpers include the type-scale scanner of `ux2-01` (its examples and patterns are not app text). Test files stay out by suffix.
   - With an allow-list, a new folder (say `components/page/newModule`) would never be checked.
   - Rejected: keeping the allow-list and adding `components/page/admin`. That leaves new folders
     unguarded.
3. **Literals, not tokens** (as `ux2-06`, Decision 2).

API contract: N/A, styling only. Data shape: N/A. Cross-stack wiring: N/A. Signal tracing: N/A.
No marker, label, verdict or state is emitted for another stage.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `admin/RasterUploadSection.tsx` | The longest admin file; recently touched by the invalid-index fix. Sizes sit in step cards with fixed boxes (`:679-686`, a 44 px badge with 11 px text → 12). | 8cf336d (#187), #142; `RasterUploadSection.test.tsx` |
| `admin/RasterSteps.tsx` | The step number circle shows a check icon at 18 → 20, inside a fixed circle. | #142, #54 |
| `admin/AdminUsagePageContent.tsx` | The count grows 38 → 42 beside charts. `UsageCharts.test.tsx` and `AdminUsagePageContent.test.tsx` pin data, not sizes. | #151, #143 |
| `admin/AdminLayersPageContent.tsx` | The blocked-layer warning row (`:296-307`, text 13.5 → 14 with an 18 → 20 icon) sits in a recently changed file. | a96b1f7, #151 |
| `admin/AdminSidebar.tsx`, `AdminPageContainer.tsx`, `CategoryCard.tsx`, `CategoryForm.tsx` | None known (v2 redesign). | #151, #142 |
| `admin/AdminLoginPageContent.tsx`, `LayerTextsExampleModal.tsx`, `RasterDropZone.tsx`, `rasterStyles.ts` | None known. | #160, #159, #54 |
| `config/typeScale.test.ts` | Its names are `ux2-01`'s. Adapt the edit. Flipping to the whole src also scans `app/`, `hooks/`, `utils/` and `components/icons/`, which have no size today (grep in this run). | `ux2-01` |

## Risks / Trade-offs

- [Risk] A size added by an earlier change of this batch outside the swept paths. → Mitigation: the
  whole-src guard fails, and the coder moves it with the rule (tasks.md 2.7).
- [Risk] No layout in jsdom. → Mitigation: the manual check of group 3.
