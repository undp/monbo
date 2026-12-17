## Why

The audit found that the stepper says more than it should and the flow loses the user's place:
the bar to stage 2 is partly filled while stage 1 is still "Estás aquí" (MB-03); the locked stage
and every state line are drawn with opacity over the forest photo (MB-53); "Análisis" in the
header always lands on stage 2 even when the user was on the report (MB-09); a new stage page
opens scrolled, with the stepper cut (MB-37); and the stepper calls a skipped stage 1 "opcional"
while the start page tells the user to start there (MB-13, settled: step 1 is recommended).

## What Changes

- The two progress bars fill only when the stage before them is done or passed; no partial fill
  on the stage itself (MB-03). "Disponible" keeps meaning "can be opened" (pinned by a test).
- The stepper's texts sit on a solid dark veil and use solid colours, without opacity (MB-53).
- The flow remembers the last flow page the user opened, in the browser's flow state, and
  "Análisis" goes back there while that page still has what it shows (MB-09).
- Every flow page opens at the top of the page (MB-37).
- A skipped stage reads "Sin realizar · recomendado" (MB-13; the start page's wording is ux2-21).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `analysis-flow-stages`: the skipped stage's label; new requirements for the bars' fill, the
  stepper's veil and the scroll position of a stage page.
- `site-navigation`: "Análisis" resumes the last flow page visited.

## Impact

- Web only: `utils/flowStages.ts`, `components/page/flow/FlowStepper.tsx`,
  `components/page/flow/FlowLayout.tsx`, new `components/page/flow/FlowRouteEffects.tsx`,
  `context/DataContext.tsx` (one kept field), `components/reusable/Header/MainNavigation.tsx`,
  `test/renderWithData.tsx`, `locales/{es,en}/flow.json`, with tests.
- No farm data is added: the remembered value is a path such as `/report-generation`, kept in
  memory with the rest of the flow, and dropped with it.

## Non-goals

- The start page's subtitle (MB-13's other half) and its cards: `ux2-21-remove-styles-and-home`.
- The header's variants, the country and language menus, and the flow band's country row
  (MB-04, MB-10, MB-14, MB-55): `ux2-19-header-and-menus`.
- Remembering the scroll position inside a page.
