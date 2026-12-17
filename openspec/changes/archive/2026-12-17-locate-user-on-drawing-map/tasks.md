Paths are relative to `apps/web/`. Run one test file with `pnpm exec vitest run <path>` from there.
`UP` is `src/components/page/uploadData`. Groups 2 and 3 share files, so they run in order; group 4 is disjoint from them.

Mutants run from the repository root with
`node "$HOME/.inventures-pipeline/current/runtime/falsify.mjs" --file <path> --find <literal> --replace <literal> --test <test path>`.
"Fix tripwire" tests must be seen failing on the tree before the change they cover.

## 1. The position and its accuracy

Files: apps/web/src/components/page/uploadData/manualFarm/useMyLocation.ts, apps/web/src/components/page/uploadData/manualFarm/useMyLocation.test.ts, apps/web/src/utils/numbers.ts, apps/web/src/utils/numbers.test.ts

- [x] 1.1 Test `formatAccuracy` in `numbers.test.ts`: 11.2 → "12 m"; 0 → "1 m"; 999.4 → "1 km"; 2400 → "2,4 km" (es) and "2.4 km" (en); 2410 → "2,5 km". Fix tripwire. Mutant in `numbers.ts`: replace the `Math.ceil` of the metres with `Math.round`.
- [x] 1.2 Test the hook in `useMyLocation.test.ts` with a fake `navigator.geolocation`: nothing is asked on mount; `locate` asks once with `enableHighAccuracy: true`, `timeout: 15000` and `maximumAge: 0`, and is `locating`; an answer is `found` and calls `onFound`; code 1 is `denied`; codes 2 and 3, and no `navigator.geolocation`, are `unavailable` and don't call `onFound`; a second `locate` goes back to `locating`. Fix tripwire. Mutant in `useMyLocation.ts`: the denied code compared with 2 instead of 1.
- [x] 1.3 Write `formatAccuracy` and the hook (design decisions 1 and 4).

## 2. The mark on the map

Files: apps/web/src/components/page/uploadData/manualFarm/DrawingMap.tsx, apps/web/src/components/page/uploadData/manualFarm/DrawingMap.test.tsx, apps/web/src/config/mapStyles.ts

- [x] 2.1 Write `DrawingMap.test.tsx` with `@vis.gl/react-google-maps` mocked and a fake map and `google.maps.Circle`: a `focus` with `bounds` calls `fitBounds` with them and neither `setZoom` nor `panTo`; with a `location`, one circle has its centre, its accuracy as radius and `clickable: false`, and it is removed when the location is null. Fix tripwire. Mutant in `DrawingMap.tsx`: the location circle's `radius` set to `radius`, the farm's.
- [x] 2.2 In the same file: a `focus` with `center` zooms to 17 and pans, and with `keepZoom` only pans. Regression guard. Mutant in `DrawingMap.tsx`: `--find "if (!focus.keepZoom) map.setZoom(FOCUS_ZOOM);"` `--replace "map.setZoom(FOCUS_ZOOM);"`.
- [x] 2.3 Implement design decisions 2 and 3.

## 3. The button and its messages

Files: apps/web/src/components/page/uploadData/manualFarm/MyLocation.tsx, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx, apps/web/src/locales/es/manualFarm.json, apps/web/src/locales/en/manualFarm.json

- [x] 3.1 Test in `ManualFarmModal.test.tsx`: opening the modal doesn't ask for the position; pressing "Mi ubicación" disables it and shows the `locating` text; an answer with 11.2 m passes `location` to the map, focuses on `drawingBounds` with a 150 m radius and shows "precisión ± 12 m"; with 2,400 m the box uses 2,400 m. Fix tripwire. Mutant in `ManualFarmModal.tsx`: `Math.max(` replaced with `Math.min(` in the focus box.
- [x] 3.2 Test that the position is never farm data: with two vertices drawn it leaves the drawing as it was; in point mode with no point it places none and "Agregar" stays disabled; the row saved after using it equals the one saved without it. Regression guard. Mutant in `ManualFarmModal.tsx`: the `onFound` callback also calls `farm.onMapClick(center)`.
- [x] 3.3 Test the failures: denied and unavailable show their message in an alert, `location` is null, the button is enabled again and a map click still adds a vertex; a press after a success that then fails leaves no mark. Fix tripwire. Mutant in `MyLocation.tsx`: the message's key fixed to `unavailable`.
- [x] 3.4 Implement design decision 4, with its exact copy in both languages and the new first step of "How to draw?".

## 4. Drawing first on a phone

Files: apps/web/src/components/page/uploadData/FarmsUploadStep.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx

- [x] 4.1 Test with `matchMedia` answering as a phone: the radios read "Dibujar en el mapa", "Plantilla Excel", "Archivo geográfico", "Archivo geográfico + Excel", the first is checked and its control shows; the right arrow selects and focuses "Plantilla Excel". Fix tripwire. Mutant in `FarmsUploadStep.tsx`: the arrow keys read `METHODS` instead of `methods`.
- [x] 4.2 Test on a phone that "Usarlo en «Archivo geográfico + Excel»" focuses that method. Fix tripwire once the order changes: see it fail with the order changed and the index still taken from `METHODS`; that is its mutant.
- [x] 4.3 Test that a chosen method stays selected when the width changes, and that without a choice a wide page keeps today's order with "Plantilla Excel" checked. The second half is a regression guard. Mutant in `FarmsUploadStep.tsx`: `chosen ?? methods[0].key` replaced with `methods[0].key`.
- [x] 4.4 Implement design decision 5.

## 5. Checks

- [ ] 5.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` exit 0.
- [x] 5.2 On the production build with a mocked API, in headless Chromium with a faked position, at 1366 and 390 px and in both languages: the button, the line, the messages and the methods' order look right, with no horizontal scroll. Google's imagery may not load there: what can't be seen is said in the pull request.
