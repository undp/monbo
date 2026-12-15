## Context

The scale, the guard and the rounding rule come from `ux2-01` and `ux2-06` (Decision 1). This change
sweeps `components/page/uploadData/`, including `manualFarm/`.

Sizes this change touches (opened in this run):

| File | Line | Today | After |
|---|---|---|---|
| `uploadData/HowToSteps.tsx` | 65 (icon) | 18 | 20 |
| `uploadData/MethodButton.tsx` | 85 (title) | 15 | 14 |
| `uploadData/MethodButton.tsx` | 96 (description) | 12.5 | 12 |
| `uploadData/DrawArea.tsx` | 68 | 13 | 14 |
| `uploadData/DrawArea.tsx` | 74 (icon) | 18 | 20 |
| `uploadData/GeoFileFieldsHelp.tsx` | 17 (`NOTE`) | 13.5 | 14 |
| `uploadData/GeoFileFieldsHelp.tsx` | 18 (`CODE`) | 13 | 14 |
| `uploadData/manualFarm/HowToDraw.tsx` | 85 (icon) | 18 | 20 |
| `uploadData/manualFarm/CoordinatesInput.tsx` | 113 (error) | 12.5 | 12 |
| `uploadData/manualFarm/manualFarmStyles.ts` | 9 (`EYEBROW`) | 11.5 | 12 |
| `uploadData/manualFarm/DrawingToolbar.tsx` | 43 (`SMALL`) | 13.5 | 14 |
| `uploadData/manualFarm/DrawingToolbar.tsx` | 79, 83 (icons) | 18 | 20 |
| `uploadData/manualFarm/ManualFarmModal.tsx` | 206 | 13.5 | 14 |
| `uploadData/manualFarm/ManualFarmModal.tsx` | 213 (icon) | 18 | 20 |
| `uploadData/manualFarm/ManualFarmModal.tsx` | 283 | 13 | 14 |
| `uploadData/manualFarm/DrawingCoordinates.tsx` | 34, 125 | 12.5 | 12 |

These are already on the scale and need no edit:
- `HowToSteps.tsx:29,59,90` (12, 14, 16);
- `uploadStepStyles.ts:19` (14);
- `MethodButton.tsx:111` (12);
- `DrawArea.tsx:55` (14);
- `PairDropZone.tsx:46` (14);
- `FileNotice.tsx:90,91` (20, 14);
- `FarmsUploadStep.tsx:356,387,477,482` (14);
- `manualFarm/HowToDraw.tsx:78` (14);
- `manualFarm/ManualFarmFields.tsx:138` (14);
- `manualFarm/DrawingToolbar.tsx:30,91` (14);
- `manualFarm/ManualFarmModal.tsx:287` (16).

`FarmsUploadStep.tsx:477,482` sit in the bottom bar, which `ux2-03` moves into `StepFooter`. If they
are gone by then, nothing is left to check.

## Goals / Non-Goals

**Goals:** every size in the upload step is on the scale, and the guard covers it.

**Non-Goals:**
- The PDF report: react-pdf's own A4 point scale, and its pagination is audit evidence.
- The audit's upload items, in `ux2-19` and `ux2-20`.

## Decisions

1. **The batch's rule applies with no exception.** The upload step has no fit requirement like the
   start page's. The 18 px icons go to 20, which is MUI's `small` icon size: the same glyph size the
   step already uses with `fontSize="small"` (`FarmsUploadStep.tsx:68-71`).
2. **Literals, not tokens** (as `ux2-06`, Decision 2).
3. **The uppercase `EYEBROW` keeps its ink2 color.** Its comment (`manualFarmStyles.ts:14`) ties
   the color to 4.5:1 at that size. 11.5 → 12 only makes it larger, so the contrast still holds.

API contract: N/A, styling only. Data shape: N/A. Cross-stack wiring: N/A. Signal tracing: N/A.
No marker, label, verdict or state is emitted for another stage.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `HowToSteps.tsx` | None known (chevron icon 18 → 20). | #147 |
| `MethodButton.tsx` | Muted unpicked cards keep 4.5:1 per their token comment (`flowStyles.ts:34-37`). Smaller text (15 → 14, 12.5 → 12) keeps the same colors. A 12 px description is still normal text, so 4.5:1 is the bar the tokens already meet. | 6e982f5 (#158) |
| `DrawArea.tsx` | Text over a veiled photo (MB-23). `ux2-20` restyles it; this change only resizes. | #147 |
| `GeoFileFieldsHelp.tsx` | None known. | #159, #97 |
| `manualFarm/HowToDraw.tsx` | None known. | #159, #158 |
| `manualFarm/CoordinatesInput.tsx` | None known (error text 12.5 → 12). | #160 |
| `manualFarm/manualFarmStyles.ts` | `EYEBROW` is shared by the modal's labels. 12 px uppercase with 0.12em letter spacing may wrap in the narrow side panel. | #160, #159, #158 |
| `manualFarm/DrawingToolbar.tsx` | `SMALL` buttons are 32 px high (`:43`). 14 px fits. | #158 |
| `manualFarm/ManualFarmModal.tsx` | The footer hint (`:283`) grows 13 → 14 next to "Cancelar"/"Agregar". `ux2-20` rewrites that footer. | #159, #158, #143 |
| `manualFarm/DrawingCoordinates.tsx` | None known. | #159, #158 |
| `config/typeScale.test.ts` | Its names are `ux2-01`'s. Adapt the edit. | `ux2-01` |

## Risks / Trade-offs

- [Risk] No layout in jsdom. → Mitigation: the manual check of group 3.
