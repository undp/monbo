Groups 1–3 write disjoint files from group 4 (recorder and GIFs); group 5 writes only tests. Run them in order.

## 1. Drawing model: the open ring is always a part

Files: apps/web/src/utils/drawing.ts, apps/web/src/utils/drawing.test.ts

- [x] 1.1 In `utils/drawing.ts`: `OpenRing` becomes `{ vertices: Ring }` (no `kind`); `startRing(drawing, kind)` becomes `startPart(drawing)`; `placementProblem` keeps only the `partOverlaps` rule; `closeOpenRing` keeps only the part branch (and its doc comment says so); update the file's header comment (`drawing.ts:7-10`) and `startRing`'s. Keep `Part.holes`, `drawingProblem`, `deleteRing`, `orientRing`, `farmRowToDrawing` and `drawingToGeometryFields` as they are (fix only the comment at `drawingToGeometryFields` that names "Add hole"). Done: `grep -n '"hole"\|kind' apps/web/src/utils/drawing.ts` shows no open-ring kind.
- [x] 1.2 In `utils/drawing.test.ts`: the `draw(...)` helper loses its `kind` argument; tests that only exercised drawing a hole ring (open hole placement, closing a hole, `startRing(farm, "hole")`) are removed; tests of `drawingProblem`, `deleteRing`, moves/inserts and `drawingToGeometryFields` over a part with holes build that part as a literal `{ exterior, holes: [...] }` and keep their assertions. Add: `startPart` on a closed farm opens exactly `{ vertices: [] }` (`toEqual`), and on a farm with an open ring returns it unchanged (regression guard). Mutant, with `startPart` written as `{ ...drawing, open: { vertices: [] } }`: `--find 'open: { vertices: [] }' --replace 'open: { vertices: [], kind: "hole" }'` in `drawing.ts`.

## 2. Hook and toolbar: no hole actions

Files: apps/web/src/components/page/uploadData/manualFarm/useFarmDrawing.ts, apps/web/src/components/page/uploadData/manualFarm/DrawingToolbar.tsx, apps/web/src/components/page/uploadData/manualFarm/DrawingCoordinates.tsx, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx, apps/web/src/components/page/uploadData/manualFarm/HowToDraw.tsx

- [x] 2.1 `useFarmDrawing.ts`: `addRing(kind)` becomes `addPart()` calling `startPart`; `instructionsKey` returns `newPart` for any open ring after the first part (no `newHole`).
- [x] 2.2 `DrawingToolbar.tsx`: remove the "Add hole" button; the discard button uses `manualFarm:actions:discardPart`; the delete-ring button always uses `manualFarm:actions:deletePart` (drop the `selectedRing.hole` switch). Keep the row's fixed 32 px height.
- [x] 2.3 `DrawingCoordinates.tsx`: the open ring's title is always `manualFarm:coordinates:part` with the next part number (no `coordinates:newHole`). Closed hole groups (`coordinates:hole`) stay.
- [x] 2.4 `ManualFarmModal.tsx`: the missing-geometry line uses `manualFarm:openRing` (string). Update the component's doc comment (`ManualFarmModal.tsx:66`) so it no longer says the polygon is drawn "with holes".
- [x] 2.5 `HowToDraw.tsx`: the steps array is `"1".."5"`.

## 3. Copy in both languages

Files: apps/web/src/locales/es/manualFarm.json, apps/web/src/locales/en/manualFarm.json

- [x] 3.1 Delete `instructions.newHole`, `actions.addHole`, `actions.deleteHole`, `coordinates.newHole` in `es` and `en`.
- [x] 3.2 Replace `actions.discard` (`{part, hole}`) with the string `actions.discardPart` ("Descartar parte" / "Discard part") and `openRing` (`{part, hole}`) with the string `openRing` ("Cierra o descarta la parte para agregar la finca." / "Close or discard the part to add the farm.").
- [x] 3.3 Reword without holes, `es` and `en`: `instructions.polygonClosed` (drop «y «Agregar hueco» para dejar fuera una zona»), `instructions.newPart` (drop «o dentro de un hueco»), `howTo.alt` (drop the hole sentence: "Después se agrega una segunda parte al lado."), `drawingErrors.ringsTouch` («Los bordes no pueden tocarse ni cruzarse: cada parte debe quedar separada de las otras.» / "Borders can't touch or cross: each part must lie apart from the others."), `drawingErrors.partOverlaps` («Una parte no puede quedar encima de otra.» / "A part can't lie on another one.").
- [x] 3.4 `howTo.steps`: delete step 5 (hole) and renumber step 6 as 5, in `es` and `en`.
- [x] 3.5 Done-condition: `grep -rn -i "hueco\|hole" apps/web/src/locales/*/manualFarm.json` lists only `coordinates.hole`, `drawingErrors.holeOutside` and `drawingErrors.holeInHole`; `pnpm exec vitest run src/locales/locales.test.ts` is green.

## 4. "How to draw" animation

Files: apps/web/scripts/record-drawing-gif.mjs, apps/web/public/images/manual-farm-drawing-es.gif, apps/web/public/images/manual-farm-drawing-en.gif

- [x] 4.1 `record-drawing-gif.mjs`: remove the `HOLE` constant and the `press(actions.addHole)` / `drawRing(HOLE)` step; update the header comment (no "Add hole").
- [x] 4.2 Re-record both GIFs with the script, following its header (app running with `NEXT_PUBLIC_GCP_MAPS_PLATFORM_API_KEY`, Playwright installed outside the repo — in the session scratchpad, not `/tmp` nor the repo —, `uv` for Pillow). **Not automatable in CI** (needs a Maps key and a browser): manual verification = open each GIF and confirm it shows the polygon, the drag and the second part, no hole, and that its size is still 768×545 (`python3 -c "from PIL import Image; print(Image.open(p).size)"` via `uv run`). If the recording can't run (no key, Playwright install fails), stop and report it as a blocker; do not commit the old GIFs as if re-recorded.

## 5. Tests

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx

- [x] 5.1 Remove the UI tests that draw a hole (`adds a hole inside the farm…`, `rejects a hole's vertex off the farm…`, `accepts a part inside a hole`) and turn `deletes a hole and a part, but keeps the last part` into `deletes a part, but keeps the last part`. Keep `edits a listed farm with a hole and two parts` (the row is built directly; the model still renders holes).
- [x] 5.2 Add `does not offer holes once the polygon is closed` (fix tripwire, red on the pre-change tree): close a polygon in the modal and assert that "Agregar parte", "Borrar vértice", "Borrar parte" are present and that no button named "Agregar hueco" or "Borrar hueco" exists. Minimal mutant on the post-change tree, in `DrawingToolbar.tsx`: `--find '{t("manualFarm:actions:addPart")}' --replace '{"Agregar hueco"}'` (a button labelled «Agregar hueco» appears); it must turn the assertion red.
- [x] 5.3 Add `explains the next part, not a hole, after "Agregar parte"` (regression guard): after closing a polygon and pressing "Agregar parte", the instructions show `instructions.newPart`'s Spanish text and the missing-geometry line shows `openRing`. Mutant: in `useFarmDrawing.ts`, `--find "\"newPart\"" --replace "\"polygonClosed\""`.
- [x] 5.4 Run `pnpm exec vitest run src/utils/drawing.test.ts src/components/page/uploadData/manualFarm src/locales` and `pnpm exec tsc --noEmit` from `apps/web`; both green.
