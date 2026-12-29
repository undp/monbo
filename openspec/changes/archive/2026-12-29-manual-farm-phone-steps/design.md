## Context

`ManualFarmModal` is full screen below 600 px (`fullScreen = useMediaQuery(theme.breakpoints.down("sm"))`,
`ManualFarmModal.tsx:84`). Its content is one grid (`ManualFarmModal.tsx:235-239`): the drawing
column (toolbar, map at `max(300px, 50svh)` tall, `ManualFarmModal.tsx:259`, tip, notices,
coordinates) and the fields panel (`<ManualFarmFields … showArea={farm.mode === "point"}>`,
`ManualFarmModal.tsx:359-361`). On a phone the grid is one column, so the fields sit below a long
drawing column. The footer counts the missing fields in one line on a phone
(`ManualFarmModal.tsx:400`) and "Agregar" is on once there is a geometry
(`disabled={!hasGeometry}`, `ManualFarmModal.tsx:421`; `hasGeometry`, `ManualFarmModal.tsx:209`).

The map mounts only after the Dialog's enter transition (`onEntered: () => setMapReady(true)`,
`ManualFarmModal.tsx:102`; `{mapReady && (`, `ManualFarmModal.tsx:266`) because Google Maps measures
its container when it mounts: `DrawingMap` passes `defaultBounds` once (`DrawingMap.tsx:72-74`).

A point's area is the last mandatory item (`if (point) mandatory.push(coreItem("area"))`,
`ManualFarmModalForm.ts:169`), rendered by `ManualFarmFields` from `formLayout(fields, showArea)`
(`ManualFarmFields.tsx:44`). It is validated only inside `validateManualFarm`
(`positiveNumber`, `ManualFarmModalForm.ts:337`; `const area = drawing?.type === "point" ? positiveNumber("area") : null`,
`ManualFarmModalForm.ts:348`), called by the form hook's `validate`, which replaces every field
error at once (`setFieldErrors(result.fieldErrors)`, `useManualFarmForm.ts:82`).

The listed farm is read once: `initial.drawing` is set only when its drawing is editable, and
`initial.notEditable` carries the reason otherwise (`ManualFarmModal.tsx:147-155`).

## Goals / Non-Goals

**Goals:** two steps below 600 px (draw, then data) as the spec describes; a point's area on the
drawing step; going back and forth keeps everything and never reloads the map.

**Non-Goals:** any change from 600 px up; new validation rules; a stepper component.

## Decisions

### D1. One `step` state, read only when `fullScreen`

`ManualFarmModalContent` gets `const [step, setStep] = useState<"draw" | "data">(initial.drawing ? "data" : "draw")`
and `const phoneSteps = fullScreen`. When `phoneSteps` is false the content renders exactly as
today: the step is kept but ignored, so crossing the breakpoint never loses it. A new farm has no
`initial.drawing`, and a listed farm that can't be edited has none either (`notEditable`), so both
open on `"draw"`; an editable one opens on `"data"`.

*Rejected:* two separate dialogs, or routing the steps: they would lose the in-memory values the
spec keeps only while the modal is open.

### D2. Hide, don't unmount; mount the map on the first visit to the drawing step

Both panels stay in the tree. The hidden one gets `display: "none"` through `sx` (conditional on
`phoneSteps && step !== …`), which removes it from the accessibility tree and from the Tab order.
`ManualFarmFields` keeps local state (the unit's "Otra" choice), so unmounting it would lose it.

The map mounts on the first moment the drawing column is visible with `mapReady` true and stays
mounted afterwards: a latch `const [drawShown, setDrawShown] = useState(false)` set to true in an
effect when `mapReady && (!phoneSteps || step === "draw")`, and the map renders on
`const showMap = mapReady && drawShown;`. An edited farm opening on the data step therefore mounts the map only when
the user presses "Volver al mapa", into a visible container, so `defaultBounds` fits a real size.
The latch is evaluated only once `mapReady` is true: `useMediaQuery` answers `false` on its first
render, so a latch read before the dialog opened would mount the map on the hidden column. Once
mounted, hiding the column with `display: none` and showing it again keeps the map instance; the
Maps API follows its container's size changes.

*Rejected:* `visibility: hidden` or off-screen positioning to keep the size while hidden: it keeps
the hidden fields reachable by assistive technology unless more attributes are added, and the
layout is harder to reason about.

### D3. `ManualFarmFields` renders a part of the form

`ManualFarmFields` gets `part?: "all" | "area" | "data"` (default `"all"`, the current behaviour):

- `"all"`: as today, `formLayout(fields, showArea)`.
- `"data"`: `formLayout(fields, showArea && part !== "data")`, so the area is left out of the
  mandatory section; the row errors (`ManualFarmFields.tsx:306`) stay here.
- `"area"`: only the area field (`renderCore("area", true)`), without section headings, and only
  when `showArea` is true.

The modal renders `part="area"` under the coordinates on the drawing step and `part="data"` in the
fields panel when `phoneSteps`, and `part="all"` otherwise. The area's value and error live in the
same `form`, so there is one source of truth.

### D4. "Continuar" and the area check

`canContinue = hasGeometry && (farm.mode !== "point" || !!form.values.area.trim())`. Pressing
"Continuar" on a point calls a new `form.validateArea(): boolean` in `useManualFarmForm`, which
sets or clears only the `area` error, using a pure `positiveNumberError(text, language)` extracted
from `positiveNumber` in `ManualFarmModalForm.ts` (both `validateManualFarm` and `validateArea` use
it, so the rule stays one). If it fails, the step stays `"draw"`. After a failed "Agregar", if the
result marks `area`, `setStep("draw")`. The step 1 footer shows the geometry line as today
(`missingGeometry` / `openRing`), or, with a geometry but no area, `manualFarm:missingFields` with
the area's label.

### D5. Step label, focus and scroll

On a phone each step starts with a label `<Box component="h3" tabIndex={-1} ref={…}>` reading
`manualFarm:steps:draw` / `manualFarm:steps:data`. On a step change (not on first render) an effect
scrolls the `DialogContent` to the top and focuses the new label. Footer buttons: step 1
"Cancelar" (`TEXT_BUTTON`) and "Continuar" (`PRIMARY_BUTTON`); step 2 "Volver al mapa"
(`TEXT_BUTTON` with `ArrowBackRoundedIcon`) and "Agregar"/"Guardar" (`PRIMARY_BUTTON`). Cancel
moves out of step 2's footer: the header's close button still cancels.

New i18n keys in both `es` and `en`: `steps.draw` ("Paso 1 de 2 · Dibuja" / "Step 1 of 2 · Draw"),
`steps.data` ("Paso 2 de 2 · Datos" / "Step 2 of 2 · Details"), `actions.continue` ("Continuar" /
"Continue"), `actions.backToMap` ("Volver al mapa" / "Back to the map").

## Data shape / API contract / cross-stack wiring

N/A: web-only layout; nothing sent to the API changes.

## Signal tracing

N/A: the change introduces no signal for another stage; the step is local UI state.

## Hazards (Step 2b)

- `ManualFarmModal.tsx`: the map measured on a hidden container would open on the wrong bounds;
  evidence: the `mapReady` gate exists for that reason (`ManualFarmModal.tsx:102`, and its comment at
  `ManualFarmModal.tsx:85`) and `defaultBounds` is applied once
  (`DrawingMap.tsx:72-74`). Mitigated by D2's latch. Second hazard: `useMediaQuery` returns `false`
  first; #313 (7de9510c) introduced `fullScreen`-based rendering here.
- `ManualFarmFields.tsx`: unmounting it loses the "Otra" unit choice held in local state
  (`ManualFarmFields.tsx:48-51`); D2 keeps it mounted. #285 (focus ring) touched its styles: no
  `outline` may be written (`config/focusRing.test.tsx`).
- `ManualFarmModalForm.ts`: number validation is locale-sensitive and was hardened in #304 and
  #305 (decimals per page language, positive and finite); the extracted helper must keep exactly
  the same three outcomes (`required`, `number`, `positive`).
- `useManualFarmForm.ts`: `validate` replaces every error (`useManualFarmForm.ts:82`);
  `validateArea` must touch only `area`, or step 2's fields would show errors before the user saw
  them.
- `ManualFarmModal.test.tsx`: `renderModal` waits for the map (`await screen.findByTestId("drawing-map")`),
  which won't mount for an edit that opens on the data step at 375 px; `*ByLabelText` also finds
  inputs inside a `display: none` panel, so visibility must be asserted with `*ByRole` (which
  honours `display: none` from the injected styles).
- `locales/{es,en}/manualFarm.json`: parity is enforced by `src/locales/locales.test.ts`.
- `docs/onboarding.md` §3.3 "Phones": switch components with `useMediaQuery` only when the phone
  renders something different (this one does); tests use `stubViewportWidth`.

## Risks / Trade-offs

- [The Maps API doesn't follow a container that comes back from `display: none`] → it observes
  its container's size; the manual check in tasks covers it on a real phone.
- [A user expects "Agregar" on step 1] → the footer and label make the next step explicit; the
  manual check covers it.
- [Rotating a phone past 600 px mid-flow] → the desktop layout shows everything (D1).

## Size

This change has 21 tasks, one over the planner's guide of 20. It stays as one change because the
two steps, the area check and the footers share one component (`ManualFarmModal.tsx`) and one
state. Split, a change would ship a phone dialog with a step and no way forward, or a "Continuar"
with no area check. It touches 8 files, well under the limit of 15, and most tasks are single-test
tripwires.
