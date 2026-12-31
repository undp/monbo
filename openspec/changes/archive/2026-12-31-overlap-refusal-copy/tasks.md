Run web commands from `apps/web`. Needs the regenerated `schema.d.ts` from
`bound-overlap-check`, which comes first in the same PR. Groups 1–3 are disjoint.

## 1. Error and message

Files: apps/web/src/utils/validationRefusal.ts, apps/web/src/interfaces/PolygonValidation.ts, apps/web/src/api/polygonValidation.ts

- [x] 1.1 Create `utils/validationRefusal.ts` as design D1 says, and re-export
  `ValidationRefusal` from `interfaces/PolygonValidation`.
- [x] 1.2 `validatePolygons` throws `ValidatePolygonsRequestError` for a coded refusal
  and the plain error otherwise (design D1).

## 2. Pages and texts

Files: apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 Both `catch` blocks show `validationRefusalMessage(error, t)` (design D2).
- [x] 2.2 Add `validationRefusals.too_many_overlaps` in `es` and `en` with the texts of
  the proposal.

## 3. Tests

Files: apps/web/src/utils/validationRefusal.test.ts, apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx

Every mutant runs through
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <s> --replace <s> --test <t>`
(paths from the repo root).

- [x] 3.1 `validationRefusal.test.ts`: a `ValidatePolygonsRequestError` with
  `too_many_overlaps` reads exactly the Spanish and the English text; a plain `Error`
  and an unknown code read the generic text. **Fix tripwire**. Mutant: `--file
  apps/web/src/utils/validationRefusal.ts --find "  too_many_overlaps: true," --replace
  ""`.
- [x] 3.2 Upload page test: `validatePolygons` rejecting with the refusal shows the
  Spanish text in the snackbar. **Fix tripwire**. Mutant: in
  `PolygonsValidationUploadDataPageContent.tsx`, `--find "validationRefusalMessage(error, t)"
  --replace "t(\"common:snackbarAlerts:performingAnalysisError\")"`.
- [x] 3.3 Analysis page test: the same for a direct entry that validates first.
  **Fix tripwire**. Mutant: the same replacement in
  `TerritorialAnalysisLayersPageContent.tsx`.
- [x] 3.4 `src/locales/locales.test.ts` green.

## 4. Checks

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test`,
  `pnpm run build`, and the `schema.d.ts` check.
