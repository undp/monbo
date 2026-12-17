## Context

- The layer chip formats the size: `t("common:layerResults:notAssessable", { size: formatNumber(size, 0, language) })`
  (`apps/web/src/utils/layerCategories.ts:61-65`).
- The row note passes it raw: `t("reportGeneration:subPixel:rowNote", { size: result.notAssessableAt })`
  (`apps/web/src/utils/report/sections.tsx:448-451`).
- The verdict sentence passes it raw too: `verdictText` with `size` from
  `notAssessableGroups` (`sections.tsx:463-471`), and `verdictSentence(verdict, t)` has no
  `language` (`sections.tsx:456`).
- Comments: `layerCategories.ts:76` says `classifyResult` is "unknown" only for null;
  `useNoObservationsCountByMap.tsx:6-9` says the count is null "when no farm of that layer
  has a result"; `validationResults.ts:103` reads "its result its country alert".

Suggestions from #223 (review 6154899145, items 1–3) and #224 (review 6157252821, first
item). The #224 suggestion on the "Límite aproximado" tooltip was declined by the user and
is not part of this change.

## Goals / Non-Goals

**Goals:** one number format for the pixel size on the farm sheet; comments that match the code.

**Non-Goals:** changing the chip's format (0 decimals), the stage 2 screens (they only use
the chip) or any text.

## Decisions

1. **Reuse the chip's call.** `verdictSentence` gets `language` and formats each group's
   `size` with `formatNumber(size, 0, language)`; `LayerResultRow` formats
   `result.notAssessableAt` the same way. Rejected: storing a formatted string in
   `LayerResult` (it would carry presentation into the classification type that the
   exports and stage 2 also read).
2. **Test with a size that formats differently from its raw value**: a 10 000 m pixel
   ("10.000" in Spanish). Today's sizes (10, 30) format identically, which is why the
   mismatch is invisible.

## Hazards (per file touched)

- `apps/web/src/utils/report/sections.tsx`: the PDF worker renders the same tree
  (`report.tsx`), so a signature change of `verdictSentence` must update its only caller
  (`PlotVerdictCard`, `sections.tsx:514-532`); `tsc` enforces it.
- `apps/web/src/utils/report.test.tsx`: chip texts are upper-cased and "SIN DATO" also
  appears in category chips; anchor assertions to the verdict block (review of #223,
  comment 4772775130).
- `apps/web/src/utils/layerCategories.ts`, `apps/web/src/hooks/useNoObservationsCountByMap.tsx`,
  `apps/web/src/utils/validationResults.ts`: comment-only edits; no known hazard.

## Signal tracing

N/A: no new signal.

## Data shape / API contract / cross-stack wiring

N/A: web-only, no contract.

## Risks / Trade-offs

- [`formatNumber` with 0 decimals rounds a non-integer pixel (2.5 m → "3 m")] → that is
  already what the chip shows; the change only makes the note and sentence agree with it.
