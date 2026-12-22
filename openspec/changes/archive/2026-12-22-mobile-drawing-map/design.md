## Context

All paths below are under `apps/web/src/`.

- `components/page/uploadData/manualFarm/ManualFarmModal.tsx:83` makes the dialog full screen below `sm`. The map box is `height: { xs: 300, md: 440 }` (`ManualFarmModal.tsx:246`).
- The footer (`ManualFarmModal.tsx:352-406`) is a `role="status"` box with id `footerId` holding the missing-geometry line and the missing-fields line (`manualFarm:missingFields`, "Faltan datos: {{fields}}.", `locales/es/manualFarm.json:83`), then "Cancelar" and the add button, whose `aria-describedby` is `footerId` while anything is missing (`ManualFarmModal.tsx:399-401`).
- The instruction box renders `manualFarm:instructions:<key>` (`ManualFarmModal.tsx:296`; texts at `locales/es/manualFarm.json:12-16`). `HowToDraw.tsx:87` renders `manualFarm:howTo:steps:<n>` (steps 2–4 say "Haz clic" and "clic derecho", `locales/es/manualFarm.json:24-26`). `DrawingCoordinates.tsx:123` renders `manualFarm:coordinates:selectHint` ("Haz clic en una fila…", `locales/es/manualFarm.json:56`).

## Goals / Non-Goals

**Goals:**
- On a phone the map, not the footer, gets the screen.
- The wording matches the device: a touch screen never reads "clic".

**Non-Goals:**
- No change to how drawing works on touch (Google Maps' touch handling, vertex dragging, "Mi ubicación").
- No change to the fields' own validation or to which fields are required.
- No change from 600 px up apart from the touch wording, which follows the pointer, not the width (a touch laptop gets it too).

## Decisions

1. **Map height** `height: { xs: "max(300px, 50svh)", sm: 300, md: 440 }`, so only phones change.
2. **One-line count, list kept for assistive tech.** Below `sm` (the existing `fullScreen` flag, `ManualFarmModal.tsx:83`) the missing-fields line renders `t("manualFarm:missingFieldsCount", { count })` ("Faltan {{count}} datos." / "{{count}} fields missing.", with `_one`) visibly, and the full `missingFields` sentence in a visually-hidden span inside the same status box, so `aria-describedby` keeps naming every field. Alternative rejected: dropping the list on phones; a screen-reader user would lose which fields are missing.
3. **Touch detection** with a hook `hooks/useTouchScreen.ts`: `useMediaQuery("(hover: none) and (pointer: coarse)")`. Each affected text has a touch variant key: `instructionsTouch.{polygon,polygonClosed,point,newPart}`, `howTo.stepsTouch.{2,3,4}`, `coordinates.selectHintTouch`; the components pick the key by the hook. Alternative rejected: one neutral wording ("Marca en el mapa") for every device; the user asked for the touch wording to fix the phone, and mouse users lose nothing today.
4. **Visually hidden style**: `VISUALLY_HIDDEN` from `components/page/flow/flowStyles.ts` (added by `mobile-flow-chrome`).

API contract: N/A, web only. Data shape: N/A. Cross-stack wiring: N/A.

## Risks / Trade-offs

- [`svh` support] → Supported by current Safari, Chrome and Firefox; the `max(300px, …)` keeps the old floor where it is not.
- [Hybrid devices report `hover: none` inconsistently] → Wrong wording at worst; behaviour is the same.

## Hazards (Step 2b)

- `components/page/uploadData/manualFarm/ManualFarmModal.tsx`: numbers read in the page language (#304) and "Mi ubicación" (#293, spec "The drawing map can go to the user's location") live here; the footer's `aria-describedby` contract (`ManualFarmModal.tsx:399-401`) must keep naming the missing fields.
- `components/page/uploadData/manualFarm/HowToDraw.tsx`: the animation's alt text describes clicking (`locales/es/manualFarm.json:21`); it describes the animation, which shows a mouse, so it stays.
- `components/page/uploadData/manualFarm/DrawingCoordinates.tsx`: no known hazard beyond the text.
- `hooks/useTouchScreen.ts`: new file, no known hazard.
- `locales/{es,en}/manualFarm.json`: parity test.
- `src/test/viewport.ts`: extended with a touch option; its other users must keep working.

## Signal tracing

N/A: the change introduces no signal between stages.
