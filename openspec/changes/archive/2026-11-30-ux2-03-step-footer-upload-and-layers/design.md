## Context

- `FarmsUploadStep`'s `page` variant renders a `FlowBottomBar` only when
  `sources.length > 0 || reading || keepBar` (`apps/web/src/components/page/uploadData/FarmsUploadStep.tsx:449`),
  with two `SummaryStat`s, the empty-list text `common:farmsUpload:summary:emptyList` and the
  warning `sourcesWithProblems` (`:462-487`), and a contained button with `submitLabel`, off
  unless `canSubmit` (`:133-134`, `:452-459`). `keepBar` exists so an emptied list keeps the bar
  (`:94-99`); both upload pages pass `keepBar={!!farmsData}`
  (`polygonsValidation/PolygonsValidationUploadDataPageContent.tsx:205-212`,
  `territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx:146-153`).
- Stage 2's upload label is `territorialAnalysis:uploadDataPage:continue` "Continuar"
  (`locales/es/territorialAnalysis.json:11`).
- The layers page ends with a `FlowBottomBar` with two `SummaryStat`s and "Analizar", off when no
  layer is ticked (`TerritorialAnalysisLayersPageContent.tsx:396`, `:469-516`). Its
  `onSeePolygons` already knows where the user came from: the validation results when there is a
  validation, else the stage 2 upload (`:365-375`).
- Tests: `FarmsUploadStep.test.tsx:151-170` pin "no submit bar on an empty list" and the kept bar;
  the two page tests mock `FarmsUploadStep` and read `data-keep-bar`
  (`TerritorialAnalysisUploadDataPageContent.test.tsx:14-30`, `:128-137`); the layers test reads
  the bar's counts by walking up from the "Analizar" button (`:71-78`).

## Goals / Non-Goals

**Goals:** the three pages on `StepFooter`, with the reason and verb + object labels.

**Non-Goals:** see proposal.

## Decisions

### 1. Upload pages

- `FarmsUploadStep` (`page` variant) always renders
  `<StepFooter label={t("flow:stepFooter.label")} counters={…} reason={reason} primary={{ label: submitLabel, onClick: submit, disabled: !canSubmit, icon: "forward" }} />`,
  with the two `SummaryStat`s as counters and
  `reason = sources.length === 0 && !reading ? t("common:farmsUpload:summary:emptyReason") : summary.sourcesWithProblems > 0 ? t("common:farmsUpload:summary:sourcesWithProblems", { count }) : null`.
- `keepBar` is removed from the props, both pages and both page tests.
- `common.json`: `summary.emptyList` is replaced by `summary.emptyReason` "Sube o dibuja al menos
  una finca." / "Upload or draw at least one farm.".
- Stage 2: `uploadDataPage.continue` is replaced by `uploadDataPage.chooseLayers`
  "Elegir capas" / "Choose layers".

Rejected: keeping `keepBar` as "show the footer even when empty" (the audit asks for the footer
from the empty state on both pages; a flag nobody sets to false is dead).

### 2. Layers page

```tsx
<StepFooter
  label={t("flow:stepFooter.label")}
  counters={/* today's two SummaryStats */}
  reason={canAnalyze ? null : t("territorialAnalysis:uploadDataPage:noLayerReason")}
  back={{ label: t("flow:stepFooter.back"), onClick: onSeePolygons }}
  primary={{ label: t("territorialAnalysis:uploadDataPage:analyze"), onClick: onAnalyze, disabled: !canAnalyze, icon: "forward" }}
/>
```

`noLayerReason`: "Elige al menos una capa." / "Choose at least one layer.". "Volver" reuses
`onSeePolygons`, so it goes where "Ver polígonos" goes.

Rejected: "Volver" with `router.back()` (a reload or a direct link has no history in the flow).

## Risks / Trade-offs

- [The footer on an empty stage 1 upload reads as a dead end] → the reason says what to do.
- [Tests that walk the DOM up from the button break with the new structure] → the layers test's
  `summary()` reads the footer `region`'s text instead.

## Migration Plan

N/A.

## Open Questions

None.

## API contract

N/A: no API change.

## Data shape

N/A: `keepBar` is a prop, not stored state.

## Signal tracing

N/A: no signal; the footer's CSS variable is `ux2-02`'s.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/components/page/uploadData/FarmsUploadStep.tsx` | `canSubmit` also waits for files being re-read for the country; the footer must keep using it unchanged, or a list mid-read could be sent. | `FarmsUploadStep.tsx:133-134`, `useUploadSources.ts:210-213` |
| `apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx` | Two cases pin today's "no bar when empty" and the kept bar; they flip with this change. | `FarmsUploadStep.test.tsx:151-170` |
| `apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx` | Only `keepBar` goes; `onUpload` and the manual-validation reconciling must not move. | `:205-212`, `07b912f` |
| `apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx` | Its `FarmsUploadStep` mock declares `keepBar`; drop it from the mock. | `:25-30` |
| `apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx` | The label key changes; `onContinue`'s routing stays. | `:146-153`, `d0a975b` |
| `apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.test.tsx` | Finds the button by "Continuar" and reads `data-keep-bar`. | `:47`, `:57`, `:122-137` |
| `apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx` | The loading screen returns before the footer (`:381-391`); the footer must stay after it, not shown while analysing. | `:381-394` |
| `apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx` | `summary()` walks up from the button. | `:71-78` |
| `apps/web/src/locales/{es,en}/common.json`, `territorialAnalysis.json` | Parity test; removed keys must not be used anywhere (`usedKeys.test.ts`). | `src/locales/` tests |
