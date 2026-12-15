## Context

`list-excluded-farms-in-report` (archived 2026-11-30, PR #212, EUDR-8 / undp/monbo#200) added an
`ExcludedFarmsPage` right after the cover (`apps/web/src/utils/report.tsx:146-153`,
`apps/web/src/utils/report/sections.tsx:335-375`), an index entry on the cover
(`sections.tsx:223-230`, anchor `REPORT_ANCHORS.excludedFarms` at `sections.tsx:68`), and carried
`excludedFarms` through the report pipeline:

- `ReportContext` builds `ReportExcludedFarm[]` from `territorialAnalysisParams.excludedFarms` and
  `farmsData` (`apps/web/src/context/ReportContext.tsx:265-272`, with `farmProducer` at
  `ReportContext.tsx:182`), puts it in the selection key (`ReportContext.tsx:281`) and sends it in
  the render request (`ReportContext.tsx:352`) and in the ZIP `start` (`ReportContext.tsx:434`);
- the worker protocol carries it (`apps/web/src/workers/reportPdfProtocol.ts:32,52`) and the worker
  passes it to `ReportDocument` (`apps/web/src/workers/reportPdf.worker.tsx:85,100,127,151,173,209`);
- `ReportExcludedFarm` and `exclusionReasonText` live in `apps/web/src/utils/analysisExclusions.ts:19-34`.

The user asked to remove the section: the farms left out are already absent from the polygons the
report page offers.

## Goals / Non-Goals

**Goals:**
- No page of any report PDF lists or mentions the farms the analysis left out.
- Remove the plumbing that existed only for that section, so no dead field travels to the worker.

**Non-Goals:**
- Changing which farms the analysis leaves out, the stage 2 banner, or
  `territorialAnalysisParams.excludedFarms` (still read by `useVisibleDataForAnalysisPage`,
  `apps/web/src/hooks/useVisibleDataForAnalysisPage.tsx:15-25`, and by the stage 2 page,
  `TerritorialAnalysisLayersPageContent.tsx:293-319`).
- Any other report change (cover, header, footer, formats): the next two changes of this batch.
- Docs: the `documenter` updates `docs/onboarding.md` §8 and `docs/deforestation_calculation.md`
  (line 56 describes the section) at the end of the batch.

## Decisions

1. **Remove the field end to end, not just the page.** Dropping only `ExcludedFarmsPage` would leave
   `excludedFarms` in the worker protocol and the selection key with no reader; a later reader could
   reintroduce the section by accident, and the key would re-render the PDF for a change that no
   longer affects it. Removed: `ReportDocument`'s `excludedFarms` prop, `CoverPage`'s
   `hasExcludedFarms`, `REPORT_ANCHORS.excludedFarms`, `ExcludedFarmsPage`, the protocol and worker
   fields, the `ReportContext` mapping, `farmProducer` (its only caller is that mapping) and the
   `Selection.excludedFarms` field. Alternative rejected: keep the field "for later" — YAGNI, and
   the type system makes reintroducing it a visible change.
2. **`ExcludedFarm`, `ExclusionReason` and `analysisExclusions` stay**; only `ReportExcludedFarm` and
   `exclusionReasonText` go (no other caller: `grep -rn exclusionReasonText apps/web/src` lists only
   `sections.tsx`, its own test and the worker test). `geometryErrorText` stays: stage 1 uses it.
3. **Translation keys**: remove `reportGeneration.excludedFarms` and
   `reportGeneration.coverPage.index.excludedFarms` in both locales
   (`apps/web/src/locales/es/reportGeneration.json:98,104-113`, same in `en`). The worker keeps the
   `polygonValidation` namespace (`reportPdf.worker.tsx:36`): the country alerts use it
   (`apps/web/src/utils/countryAlerts.ts:19-25`).
4. **The worker test that checked the exclusion reason's namespace** (`reportPdf.worker.test.tsx:318-341`)
   is rewritten to check a country alert's text through the worker's `t`, so the namespace keeps a
   test.

API contract, data shape, cross-stack wiring: N/A — web only; no API route or model changes.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/utils/report.tsx` | A farm left out must still have no sheet: the farms passed are only the analysed ones; removing the prop must not change `farmsData`. | `report.tsx:155-160`; PR #212 |
| `apps/web/src/utils/report/sections.tsx` | The cover's index links must match existing anchors one to one (test `links its index to the sections`). | `report.test.tsx:172-184` |
| `apps/web/src/context/ReportContext.tsx` | The selection `key` decides when a PDF is re-rendered; dropping a member must not drop `countryAlerts` or the run. | `ReportContext.tsx:273-283` |
| `apps/web/src/workers/reportPdfProtocol.ts`, `reportPdf.worker.tsx` | Protocol and worker must change together, or a ZIP `start` loses fields silently (structured clone). | `reportPdf.worker.tsx:151-209` |
| `apps/web/src/utils/analysisExclusions.ts` | `ExcludedFarm` is used by stage 2 and `DataContext`; only the report types go. | `DataContext.tsx:67` |
| `apps/web/src/utils/reportAcceptance.test.tsx` | EUDR acceptance meaning change (F10): intentional, requested by the user; the spec delta records it. | `reportAcceptance.test.tsx:237-241` |
| locales `reportGeneration.json` | Parity test fails on a key left in one locale. | `src/locales/locales.test.ts` |

## Signal tracing

N/A — the change removes a field; it introduces no marker, state or verdict.

## Risks / Trade-offs

- [A reader of a report no longer sees which farms were left out] → by the user's decision; stage 2
  still names them, and the report never claims to cover every uploaded farm.
