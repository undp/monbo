## Why

On a 375×812 phone the flow's frame takes most of the screen before any content: the stepper is a 175 px vertical list, the fixed step footer is 102 to 131 px in three rows, and on the upload page the four method cards (about 125 px each, with 12 px descriptions) push the drop zone two screens down (design review of 10 Dec 2026, items A3 and A5; measured on `dev` on 22 Dec 2026). The validation tabs also overflow: "Con error de geometría (0)" ends at x = 464, and on the report the footer buttons wrap into two lines.

## What Changes

- Below 600 px the stepper is one row: the three stage dots, and only the current stage's name visible. The other names and the state lines stay in the accessible names. CSS only: the stepper is server-rendered.
- Below 600 px the step footer is two rows: one line with the reason when the primary button is off, or the counters otherwise, and one line of buttons whose labels never wrap. An action can carry a short label used below 600 px; the report's "Actualizar vista previa" becomes "Actualizar".
- Below 600 px the upload methods are a 2×2 grid of icon and title; each description stays in the radio's accessible name but is visually hidden, and the "N cargadas" pill moves under the title.
- The validation result tabs scroll sideways when they don't fit.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `analysis-flow-stages`: the stepper's narrow layout is one row; the step footer's narrow layout is two rows, with the reason replacing the counters.
- `farm-upload`: on a phone the upload methods are a 2×2 grid without visible descriptions.
- `validation-results`: the result tabs scroll when they don't fit.

## Impact

- `apps/web/src/components/page/flow/FlowStepper.tsx`, `StepFooter.tsx`, `components/page/reportGeneration/ReportActions.tsx`, `components/page/uploadData/FarmsUploadStep.tsx`, `MethodButton.tsx`, `components/page/polygonsValidation/ValidationResultsTable.tsx`, `locales/{es,en}/reportGeneration.json`, and their tests.
- Desktop and tablet (600 px and up) are unchanged.
- No API, contract or environment change.
