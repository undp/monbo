## Why

The December 2026 QA found five places where Monbo shows something without saying what it means or what to do next:

- **Findings 1 to 3, in the admin.** A fixed field shows three switches that can't be used (`FieldRow.tsx:170-193`), and on the ID "Required" is off, which looks like an error. The lock on a category's polarity says its results "would read the other way round" without saying what happens or where to hide the layers. A category's card names its layers twice: in its summary and in each lock.
- **Finding 4, on the usage page.** The weekly chart has no definitions, so more analyses than sessions looks like a counting error. It isn't: every successful analysis counts (`aggregate.py:45-50`), and a session counts once (`aggregate.py:59-61`).
- **Finding 13, on the territorial analysis map.** The opacity slider has a name for screen readers only (`MapView.tsx:315`).

## What Changes

- A fixed field's row says its state as text ("Siempre activo · Opcional · En el reporte") instead of showing three switches. Suggested and custom fields keep theirs.
- The polarity lock says the consequence (a farm with findings could come out without them, and the other way round) and the step, with an "Ir a capas" link. With unsaved changes in the editor, the link warns first that they will be lost.
- A category's card names each layer once, published and hidden apart. Its locks say only what to do, with one "Ir a capas" link.
- The weekly chart has the definitions of sessions, analyses and reports downloaded beside it.
- The map's legend shows "Opacidad de la capa: 50%" over the slider, and the percentage follows it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `upload-fields`: a core field's row says its state as text, without switches.
- `layer-administration`: how a category's card and editor name the layers that lock them, and the link to the layers page.
- `usage-dashboard`: the weekly chart defines its three figures.
- `territorial-analysis`: the opacity control's name and value are visible.

## Non-goals

- The rules themselves: what locks a category or a field doesn't change, in the web or in the API.
- The API's own refusal messages, and the category editor's `temporal` lock.
- The usage PDF report and how usage is counted.
- A warning about unsaved changes on the editor's other exits ("Cancel", the way back, the sidebar): only the new link has one.
- The QA's other findings.

## Impact

Web only (`apps/web/src/`): five components, one new small component, a comment in `categoryRules.ts`, the `admin` texts in `es` and `en`, and their tests. No API, contract, data, dependency or infrastructure change.
