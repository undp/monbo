## Why

The upload pages show their bar only once something is loaded (MB-16: "Validar polígonos" appears
late, with no reason), the stage 2 upload's button says "Continuar" (decision 2: verb + object),
and the layers page's "Analizar" is off with no reason and no way back. `ux2-02` built the shared
`StepFooter`; this change moves these three pages onto it.

## What Changes

- Both upload pages (stage 1 and stage 2) render the `StepFooter` from the empty list on:
  - counters: polygons and points;
  - the button off with the reason "Sube o dibuja al menos una finca." on an empty list, or
    "N fuentes con problemas" while a source has problems;
  - stage 1's button stays "Validar polígonos"; stage 2's "Continuar" becomes "Elegir capas".
- The `keepBar` prop of `FarmsUploadStep` goes away: the footer is always there.
- The layers page renders the `StepFooter` with its counters (polygons, layers in categories), a
  "Volver" link (to the validation results when there is a validation, else to the stage 2
  upload, as "Ver polígonos" does today), "Analizar", and the reason "Elige al menos una capa."
  when no layer is ticked.
- These pages stop using `FlowBottomBar` (deleted in `ux2-05`).

## Non-goals

- The upload page's own content (cards, list, drawing modal): `ux2-21`, `ux2-22`, `ux2-23`.
- Stage 2's upload subtitle without data (MB-34): `ux2-23`.
- The "embedded" variant of `FarmsUploadStep` and its own button: unchanged.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `farm-upload`: adds "The upload page's footer shows from the empty list".
- `territorial-analysis`: adds "The layers page's footer says what is missing and leads back".

## Impact

- `apps/web/src/components/page/uploadData/FarmsUploadStep.tsx`, both upload page contents, the
  layers page content, their tests.
- `apps/web/src/locales/{es,en}/common.json`, `territorialAnalysis.json`.
- No API, contract or dependency change.
