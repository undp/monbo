## Context

`add-result-comments` adds `resultComments` / `setResultComments` to `DataContext`. This change
decides when they go away.

The stage 2 layers page (`TerritorialAnalysisLayersPageContent.tsx`) starts an analysis by setting
`analysisMode`: "Analizar" is `const onAnalyze = useCallback(() => setAnalysisMode("draft"), [])`
(`:416`, wired at `:540`); an outdated analysis restarts on opening in `"recalculate"` mode
(`recalculateOnOpen`, `:126-132`). `performAnalysis` stores a successful response and, only for a
draft, clears the draft: `if (mode === "draft") setAnalysisDraft(null);` (`:328`). A failed request
leaves the earlier results in place (the `catch` at `:337-346`).

Both upload pages drop the results of the earlier farms when new ones are parsed:
`setTerritorialAnalysisResults(null)` at `TerritorialAnalysisUploadDataPageContent.tsx:92` and
`PolygonsValidationUploadDataPageContent.tsx:178`.

Removing a farm goes through `RemoveFarmButton` (an `ActionModal` confirmation, description at
`RemoveFarmButton.tsx:47`) and `useRemoveFarm`, which filters the farm out (`useRemoveFarm.ts:36`)
and invalidates the analysis when there is one (`:38`), which the layers page then recalculates.

## Goals / Non-Goals

**Goals:**
- Warn before a user-started analysis discards comments; discard only on success.
- Keep comments through an automatic recalculation.
- Drop comments with new farms; drop a removed farm's comment, and say so in its confirmation.

**Non-Goals:**
- Warnings on upload; keeping comments across a new analysis.

## Decisions

### D1. Gate "Analizar" on the comment count

```ts
const commentCount = Object.keys(resultComments).length;
const onAnalyze = useCallback(
  () => (commentCount > 0 ? setConfirmingDiscard(true) : setAnalysisMode("draft")),
  [commentCount]
);
```

The warning is an `ActionModal` with `tone="warn"` and `WarningAmberRoundedIcon`, as
`RestartAnalysisModal` does, rendered by the page. "Analizar y descartar" closes it and calls
`setAnalysisMode("draft")`. The analysis itself is unchanged.

### D2. Discard on success, in the draft branch only

The draft branch becomes:

```ts
if (mode === "draft") {
  setAnalysisDraft(null);
  setResultComments({});
}
```

so a recalculation (`mode === "recalculate"`) keeps them and a failure never reaches it.

Alternative rejected: *clear on confirming the warning.* A failed analysis would keep the earlier
results but lose their comments.

### D3. New farms and removed farms

- Each upload page adds `setResultComments({});` next to its `setTerritorialAnalysisResults(null)`.
- `useRemoveFarm` adds `setResultComments((prev) => withoutComment(prev, farmId));` after the
  `setFarmsData` filter.
- `RemoveFarmButton` reads `resultComments` and, when `resultComments[farmId]` is set, passes
  ``description={`${t("polygonValidation:removeFarm:description")} ${t("polygonValidation:removeFarm:commentDiscarded")}`}``.

Alternative rejected: *drop every comment on a removal.* The removal triggers a recalculation of
the same choices, which keeps comments (D2), so dropping the others would contradict the rule for
recalculations.

### D4. Texts

- `territorialAnalysis:uploadDataPage.discardComments.{title, description_one,
  description_other, cancel, confirm}`: "Se descartarán los comentarios"; "Hay {{count}} polígono
  con comentario. Un análisis nuevo cambia los resultados que justifican, así que se borrarán." /
  "Hay {{count}} polígonos con comentario. …"; "Cancelar"; "Analizar y descartar"; and English
  ("Comments will be discarded"; "{{count}} polygon has a comment. …" / "{{count}} polygons have a
  comment. A new analysis changes the results they justify, so they will be deleted."; "Cancel";
  "Analyze and discard").
- `polygonValidation:removeFarm.commentDiscarded`: "También se descarta su comentario." / "Its
  comment is discarded too."

## Data shape

N/A: no new state; this change only writes `resultComments`.

## API contract

N/A: no route or model change.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx` | The analysis is started by an effect watching `analysisMode`; setting it anywhere else (or setting it before the user confirms) starts a request | `:365-414`, `:416`; spec "The analysis starts only when the user asks" |
| `components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx` | The same `performAnalysis` serves draft and recalculation; clearing outside the draft branch drops comments on a recalculation | `:328`, `:126-132` |
| `components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx` | A parse that finishes after a reset or an unmount must not write state; the clear goes after the generation guard, next to the other drops | `:74-94` |
| `components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx` | Same guard as above | `:165-180` |
| `hooks/useRemoveFarm.ts` | It edits several pieces of state in one call; a removal that leaves the comment would resurface it if the same ID is uploaded later in the same flow | `:25-38` |
| `components/page/polygonsValidation/RemoveFarmButton.tsx` | No test exists today; the confirmation's wording is the only signal to the user | `RemoveFarmButton.tsx:42-56` |
| `locales/*/{territorialAnalysis,polygonValidation}.json` | A key in one locale only fails `locales.test.ts`; a plural needs both `_one` and `_other` | `CLAUDE.md` Testing |

## Signal tracing

N/A: no pipeline signal.

## Risks / Trade-offs

- [A recalculation can change a commented result] → Accepted by the user: Monbo started it, with
  the same choices. The PDF prints the comment next to the current results, so a reader sees both.
- [The warning counts comments of every farm, also ones outside the visible subset] → Comments
  exist only for analysed farms, so the count matches what the results page showed.

## Open Questions

None.
