## Why

The audit found three small inconsistencies that make the interface read wrong. Removing things
looks different everywhere ("Quitar todos" is a blue link, "Quitar archivo" black bold text) and
the country-change confirmation paints the destructive "Empezar de nuevo" in the primary blue
(MB-07). The upload methods not chosen have a grey background and look disabled (MB-15), a choice
recorded in #158 that the audit reverses. On the start page only card 2 has chips, so cards 1 and 3
leave empty space and their links sit at another height (MB-11), and the subtitle says "Empieza
por el paso 1" while the stepper said "opcional" (MB-13, settled: step 1 is recommended).

## What Changes

- One remove style: a small text button in the error colour with a delete icon, shared by "Quitar
  todos" and "Quitar archivo" (`components/reusable/RemoveButton.tsx`). The country-change
  confirmation's "Empezar de nuevo" uses the error colour, not the primary blue (MB-07).
- Upload methods not chosen are white with a neutral border and their normal colours; the chosen
  one keeps the blue outline and gets a check (MB-15).
- Start page: card 1 lists its input formats and card 3 its output formats as neutral chips (card
  2 keeps its coloured category chips); the three cards' links line up at the bottom; card 1 and 3
  descriptions are shortened (MB-11). The subtitle reads "Te recomendamos partir por el paso 1. Si
  ya tienes tus polígonos validados, puedes ir directo al 2." (MB-13).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-page`: "Three step cards" (subtitle, chips on cards 1 and 3).
- `farm-upload`: "Each way to upload has its own card" (methods not chosen look active).
- `interface-style`: a requirement for remove actions and destructive confirmations.

## Impact

- Web only: `components/reusable/RemoveButton.tsx` (new),
  `components/reusable/Modals/RestartAnalysisModal.tsx`, `components/page/uploadData/`
  (`FarmsUploadStep.tsx`, `FileNotice.tsx`, `MethodButton.tsx`), `components/page/flow/flowStyles.ts`
  (the `idle*` tokens go), `components/page/landing/LandingSteps.tsx`, tests and
  `locales/{es,en}/home.json`.

## Non-goals

- The row delete icons of the upload table and the documents' remove icon in the drawing modal
  (icon buttons, already neutral-to-red on hover).
- The validation modals' "Quitar" (ux2-14), which can adopt `RemoveButton` later.
- The stepper's skipped label (ux2-18).
