## 1. Taller map and one-line count

Globs: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx, apps/web/src/locales/es/manualFarm.json, apps/web/src/locales/en/manualFarm.json

- [x] 1.1 Map box `height: { xs: "max(300px, 50svh)", sm: 300, md: 440 }`.
- [x] 1.2 Below `sm`: visible `manualFarm:missingFieldsCount` (`_one`/`_other`), full `missingFields` sentence in a `VISUALLY_HIDDEN` span inside the status box. Add the keys in both locales.
- [x] 1.3 Tests in `ManualFarmModal.test.tsx` with `stubViewportWidth(375)`:
  - fix tripwire: with 5 required fields empty, "Faltan 5 datos." is shown. Mutant: `--find "fullScreen ? t(\"manualFarm:missingFieldsCount\"" --replace "false ? t(\"manualFarm:missingFieldsCount\""` (adjusted).
  - regression guard: the add button's accessible description contains each missing field's label. Mutant: remove the hidden list span (`--find "sx={VISUALLY_HIDDEN}" --replace "hidden"`).
  - regression guard: at 1440 px the footer shows "Faltan datos: …".

## 2. Touch wording

Globs: apps/web/src/hooks/useTouchScreen.ts, apps/web/src/hooks/useTouchScreen.test.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx, apps/web/src/components/page/uploadData/manualFarm/HowToDraw.tsx, apps/web/src/components/page/uploadData/manualFarm/DrawingCoordinates.tsx, apps/web/src/locales/es/manualFarm.json, apps/web/src/locales/en/manualFarm.json, apps/web/src/test/viewport.ts

- [x] 2.1 `hooks/useTouchScreen.ts` (`(hover: none) and (pointer: coarse)`); extend `stubViewportWidth(width, { touch })` in `src/test/viewport.ts` to answer that query.
- [x] 2.2 Add touch keys in both locales: `instructionsTouch.{polygon,polygonClosed,point,newPart}`, `howTo.stepsTouch.{2,3,4}`, `coordinates.selectHintTouch` ("Toca el mapa para marcar cada vértice…"; vertex deletion via "Borrar vértice"). English: "Tap the map…".
- [x] 2.3 `ManualFarmModal`, `HowToDraw` and `DrawingCoordinates` pick the touch key when the hook is true.
- [x] 2.4 Tests:
  - fix tripwire in `ManualFarmModal.test.tsx`: with `touch: true`, polygon instructions start with "Toca el mapa". Mutant: `--find "touch ? \"instructionsTouch\"" --replace "false ? \"instructionsTouch\""` (adjusted).
  - regression guard: without touch, they start with "Haz clic en el mapa".
  - `useTouchScreen.test.ts` (regression guard): true only when the stub answers the touch query.
- [ ] 2.5 Manual: on a real phone in dev, draw a parcel and confirm the map's height and the wording. Record in the PR.
