## Why

The design review (C5) lost a whole analysis without warning: after reaching the report, going
back to stage 1's upload and pressing "Validar polígonos" re-parses the list and drops the
analysis, the comments and the report's settings
(`PolygonsValidationUploadDataPageContent.tsx:170-183`). On stage 2's upload, "Elegir capas" with a
changed list drops the validation and the analysis (`TerritorialAnalysisUploadDataPageContent.tsx:88-94`).
Neither asks first. (The reviewer's "0 fincas" after going back was most likely a full reload,
which drops the flow by design: navigation itself keeps the list, `context/DataContext.tsx:129-132,
252-256`.)

## What Changes

- Stage 1's "Validar polígonos", when an analysis exists, first asks: "Si validas de nuevo, se
  borra el análisis. ¿Continuar?" ("If you validate again, the analysis is deleted. Continue?").
  "Cancelar" keeps everything; "Continuar" validates as today.
- Stage 2's "Elegir capas", when the list changed and an analysis exists, first asks: "La lista
  cambió: si continúas, se borran la validación y el análisis. ¿Continuar?" ("The list changed: if
  you continue, the validation and the analysis are deleted. Continue?"). When there is an
  analysis but no validation (a direct entry to stage 2), it says only that the analysis is
  deleted.
- Without an analysis, both buttons act at once, as today. An unchanged list on stage 2 never asks.

## Non-goals

- Keeping the flow in `sessionStorage` across reloads (the reviewer's alternative): no farm data is
  kept beyond the page by design.
- Asking before dropping a validation without an analysis.
- The start page's "upload new data" dialog (it already asks, `hooks/useStageEntry.ts:55-80`).
- `docs/`.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `farm-upload`: confirming before a list action drops an analysis.

## Impact

- Web: `src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx`,
  `src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx`, a new
  `src/components/reusable/Modals/DropAnalysisModal.tsx`, `locales/{es,en}/common.json`, and tests.
- No API or contract change.
