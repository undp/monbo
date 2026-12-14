## Context

- Stage 1 (`PolygonsValidationUploadDataPageContent.tsx`): `onUpload(rows)` (`:217-223`) sets
  loading and calls `performFarmsGeneration(rows)`, which always re-parses and, once parsed, sets
  the validation, the analysis, the comments and the report settings back (`:170-183`, `setTerritorialAnalysisResults(null)` at `:179`). The page
  destructures `setTerritorialAnalysisResults` but not `territorialAnalysisResults` (`:34-46`). It
  renders `<LoadingScreen>` while loading (`:225-228`) and `FarmsUploadStep` with
  `onSubmit={onUpload}` (`:235-241`).
- Stage 2 (`TerritorialAnalysisUploadDataPageContent.tsx`): `onContinue(rows)` (`:125-135`) goes to
  the layers when the farms come from this very list (`farmsSourcesRevision ===
  uploadSourcesRevision`), else `parseFarms(rows)`, which drops the validation, the analysis, the
  comments and the report settings (`:88-94`). The page destructures neither
  `territorialAnalysisResults` nor `polygonsValidationResults` (`:33-45`).
- Existing confirm dialogs: `components/reusable/Modals/ActionModal.tsx:22-47` (a question with
  buttons; the description describes the dialog) and `RestartAnalysisModal.tsx:15-53` (warning icon,
  `tone="warn"`, outlined cancel, contained error-colored confirm).
- Tests: `TerritorialAnalysisUploadDataPageContent.test.tsx:16-26` mock `FarmsUploadStep` as a
  button that submits; `:81-104` "drops the results of the earlier farms when the list changed"
  (has an analysis, so it will now meet the dialog); `:106-123` the unchanged list.
  `PolygonsValidationUploadDataPageContent.test.tsx:90-131`: a `Harness` with real state for farms
  and results and spies; no analysis in it today.

## Goals / Non-Goals

**Goals:** no button on the upload pages drops an existing analysis without the user's yes.

**Non-Goals:** persisting the flow; asking when only a validation would be dropped.

## Decisions

### 1. One reusable modal

`components/reusable/Modals/DropAnalysisModal.tsx`: props `{ open: boolean; description: string;
onConfirm: () => void; onCancel: () => void }`; renders `ActionModal` with `maxWidth="sm"`, the
warning icon and `tone="warn"`, title `common:dropAnalysis:title`, and the actions
`common:dropAnalysis:cancel` (outlined, `onCancel`) and `common:dropAnalysis:confirm` (contained,
`color="error"`, `onConfirm`), like `RestartAnalysisModal`.

Keys (`common.json`, both locales):

| key | es | en |
|---|---|---|
| `dropAnalysis.title` | `Se borrará el análisis` | `The analysis will be deleted` |
| `dropAnalysis.revalidate` | `Si validas de nuevo, se borra el análisis. ¿Continuar?` | `If you validate again, the analysis is deleted. Continue?` |
| `dropAnalysis.listChanged` | `La lista cambió: si continúas, se borran la validación y el análisis. ¿Continuar?` | `The list changed: if you continue, the validation and the analysis are deleted. Continue?` |
| `dropAnalysis.listChangedAnalysisOnly` | `La lista cambió: si continúas, se borra el análisis. ¿Continuar?` | `The list changed: if you continue, the analysis is deleted. Continue?` |
| `dropAnalysis.cancel` | `Cancelar` | `Cancel` |
| `dropAnalysis.confirm` | `Continuar` | `Continue` |

`listChangedAnalysisOnly` is a planner addition: on a direct entry to stage 2 there is an analysis
but no validation, and the user's text would claim a validation is deleted.

### 2. Hold the rows until the answer

Each page keeps `const [pendingRows, setPendingRows] = useState<FarmRow[] | null>(null);` and
renders `<DropAnalysisModal open={pendingRows !== null} …>`.

- Stage 1, `onUpload`: first `if (territorialAnalysisResults) {` → `setPendingRows(rows); return;`,
  else as today. Confirm: `setPendingRows(null)`, then `setLoading(true)` and
  `performFarmsGeneration(rows)`.
- Stage 2, `onContinue`: the unchanged-list check stays first (it never asks); then
  `if (territorialAnalysisResults) {` → `setPendingRows(rows); return;`; then `void parseFarms(rows)`.
  The description is `t(polygonsValidationResults ? "common:dropAnalysis:listChanged" : "common:dropAnalysis:listChangedAnalysisOnly")`
  (that ternary on one line). Confirm: `setPendingRows(null)` then `void parseFarms(rows)`.
- Cancel on both: `setPendingRows(null)`, nothing else.

"An analysis exists" is `territorialAnalysisResults !== null`, outdated or not: an outdated
analysis is still dropped. **Rejected:** `window.confirm` (unstyled, untranslatable title);
`sessionStorage` (out of scope by the no-server-state, in-memory design).

## Data shape / API contract / cross-stack wiring

N/A: web-only dialog; no route or model changes.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx` | A response that arrives after leaving, or after a country change, is dropped by generation checks; the dialog must not bypass them (it only delays the call) | `:61-84`, `:146-168`; also edited by `validation-tabs-match-summary-cards` (`:96-115` only) |
| `src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx` | An unchanged list must keep its results and never ask | `:125-135`; spec `farm-upload` "Confirming the list keeps the results that still describe it"; #249, #246 |
| `src/components/reusable/Modals/DropAnalysisModal.tsx` (new) | The destructive answer must not be the flow's blue | spec `validation-results` "A farm can be removed…" sets that convention; `RestartAnalysisModal.tsx:44-49` |
| `src/locales/{es,en}/common.json` | Parity; "parcela", never "finca" | `locales/locales.test.ts:63-65` |

## Risks / Trade-offs

- [One more click when the user knowingly re-validates] → only when an analysis exists.

## Signal tracing

N/A: no signal is introduced.
