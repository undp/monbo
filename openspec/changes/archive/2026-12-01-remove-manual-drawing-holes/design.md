## Context

The manual drawing modal builds a `PolygonDrawing` (`apps/web/src/utils/drawing.ts:17-28`): closed `parts`, each `{ exterior, holes }`, plus one optional open ring `{ kind: "part" | "hole", vertices }` (`drawing.ts:19`). Holes enter the drawing only through the toolbar's "Add hole" (`DrawingToolbar.tsx:147-154`, `farm.addRing("hole")`), which calls `startRing(polygon, "hole")` (`useFarmDrawing.ts:65-69`, `drawing.ts:413-419`). Closing a hole ring assigns it to its part (`drawing.ts:463-476`); its vertices must lie on the farm (`placementProblem`, `drawing.ts:364-376`).

Only manual (drawn) farms can be edited (`FarmRowsTable.tsx:221-233`, `FarmsUploadStep.tsx:383`), and their geometry comes from the drawing itself (`ManualFarmModal.tsx:131-139`, `farmRowToDrawing`). Listed farms of every source are read with `farmRowToDrawing` as map references, with their holes (`ManualFarmModal.tsx:151-169`; `drawing.ts` `farmRowToDrawing`, the `[exterior, ...holes]` split). So once the toolbar cannot start a hole, a drawing being edited never has holes, but a reference can.

Since EUDR-8 the API flags every polygon with holes as `polygon_with_holes` (`apps/api/app/modules/polygons_validation/helpers.py:143-151`, `count_holes`, used at `:193-197`), and the web treats it as a geometry error excluded from the analysis (`apps/web/src/utils/analysisExclusions.ts`).

## Goals / Non-Goals

**Goals:**
- The modal cannot produce a farm with holes, and nothing in it suggests holes.
- The "How to draw" animation and steps show only what the modal offers.

**Non-Goals:**
- Changing `Part.holes`, `drawingProblem`, `deleteRing`, the map rendering of holes or the coordinates list's hole groups: they serve the model, which still carries holes for references (`farm-geometry` stays as is).
- The in-app documentation (change `document-holes-as-geometry-error`) and `docs/architecture.md` (documenter stage).

## Decisions

1. **Remove the open ring's `kind`, not only the button.** `OpenRing` becomes `{ vertices: Ring }`; `startRing(drawing, kind)` becomes `startPart(drawing)`; `placementProblem` keeps only the part rule (`partOverlaps`); `closeOpenRing` keeps only the part branch. `useFarmDrawing.addRing(kind)` becomes `addPart()`, and `instructionsKey` loses `newHole`.
   - Alternative rejected: hide the button and keep the hole code path. It leaves dead, still-tested code that suggests the feature exists, and the scope of #214 asks to remove it from `utils/drawing.ts` when it only serves hole drawing.
   - Alternative rejected: also drop `Part.holes` from the drawing model. References with holes (uploaded farms) would lose their holes on the map, which `farm-geometry` keeps.
2. **The delete-ring button always says "Delete part".** The hole label (`DrawingToolbar.tsx:171-175`) can no longer apply to a drawing being edited. `removeSelectedRing` and `deleteRing` stay generic.
3. **Translation keys.** In both `locales/es/manualFarm.json` and `locales/en/manualFarm.json`:
   - deleted: `instructions.newHole`, `actions.addHole`, `actions.deleteHole`, `coordinates.newHole`;
   - `actions.discard` (`{part, hole}`) becomes the string `actions.discardPart`; `openRing` (`{part, hole}`) becomes the string `openRing`; callers `DrawingToolbar.tsx:134`, `ManualFarmModal.tsx:343-346`, `DrawingCoordinates.tsx:79-86` updated;
   - reworded without holes: `instructions.polygonClosed`, `instructions.newPart`, `howTo.alt`, `drawingErrors.ringsTouch`, `drawingErrors.partOverlaps`;
   - `howTo.steps`: step 5 (hole) removed, old step 6 (part) becomes 5; `HowToDraw.tsx:70` maps `1..5`. The md grid (`gridTemplateRows: repeat(3, auto)`, column flow, `HowToDraw.tsx:63-65`) then reads 1-3 | 4-5;
   - kept: `coordinates.hole`, `drawingErrors.holeOutside`, `drawingErrors.holeInHole` (still emitted by `drawingProblem` over `Part.holes`, `drawing.ts:303-309`).
4. **The animation is re-recorded, not edited.** The current GIFs draw the hole before the second part (`record-drawing-gif.mjs:186-189`), so the hole stays visible in every later frame: cutting frames cannot remove it. The recorder drives the real modal, so after the code change it is re-run with the `HOLE` step and constant removed and its header comment updated; it writes both languages. The `HOW_TO_GIF` size (`HowToDraw.tsx:15`, 768×545) stays, as long as the recorder's viewport is unchanged.

## Data shape / API contract / cross-stack wiring

N/A — web-only UI and copy change; the row's geometry (GeoJSON `Polygon`/`MultiPolygon` from `drawingToGeometryFields`) keeps its shape, simply without interior rings.

## Signal tracing

N/A — the change introduces no marker, label, verdict or state consumed by another stage.

## Hazards (per touched file)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/utils/drawing.ts` | Removing the hole branch of `closeOpenRing`/`placementProblem` could also drop the generic `drawingProblem` hole rules, which references and `deleteRing` still rely on. | `drawing.ts:292-325`, `drawing.ts:561-579` |
| `apps/web/src/utils/drawing.test.ts` | ~70 hole references; many build holes through `draw(..., "hole", ...)`. Tests of `drawingProblem`/`deleteRing`/moves over holes must build the hole as a literal `Part`, not be deleted. | `drawing.test.ts:221-341` |
| `apps/web/src/components/page/uploadData/manualFarm/DrawingToolbar.tsx` | The toolbar's second row has a fixed 32 px height so the map doesn't jump; removing a button must not change that. | `DrawingToolbar.tsx:48-49`, `102-110`; PR #158 |
| `apps/web/src/components/page/uploadData/manualFarm/useFarmDrawing.ts` | `instructionsKey` picks a translation key by string; a leftover `newHole` would render a missing key silently. | `useFarmDrawing.ts:129-138` |
| `apps/web/src/components/page/uploadData/manualFarm/DrawingCoordinates.tsx` | The open-ring title switches on `open.kind`; after removing `kind`, the title must always be the next part number. | `DrawingCoordinates.tsx:77-90` |
| `apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx` | The missing-geometry line builds `openRing:${kind}`; a key change must update it in step. | `ManualFarmModal.tsx:341-347` |
| `apps/web/src/components/page/uploadData/manualFarm/HowToDraw.tsx` | The steps list is a hard-coded array of keys; leaving `"6"` renders a missing key. | `HowToDraw.tsx:70` |
| `apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx` | Tests that draw a hole through the UI (`:612`, `:632`, `:660`, `:692`) go; the one that edits a listed farm with a hole (`:843`) builds the row directly and stays valid. Its timeout comment (`:124`) is tied to the file's slowest tests. | `ManualFarmModal.test.tsx:124`, `612-705`, `843-870` |
| `apps/web/src/locales/{es,en}/manualFarm.json` | A key in one locale only fails `locales.test.ts`; `es` is the default and the source of truth for wording (neutral Spanish with tú). | `CLAUDE.md` Web conventions; PR #143 |
| `apps/web/scripts/record-drawing-gif.mjs` | It needs the app running with a Google Maps key and Playwright outside the repo; it is not run in CI, so a broken script only shows when re-run. | `record-drawing-gif.mjs:1-22` |
| `apps/web/public/images/manual-farm-drawing-{es,en}.gif` | Binary ~560 KB each, committed as normal blobs (not LFS: `.gitattributes` covers rasters); a re-record replaces them, it must stay at 768×545. | `HowToDraw.tsx:15`; PR #158 |
| `openspec/changes/remove-manual-drawing-holes/specs/manual-farm-entry/spec.md` | No known hazard. | — |

## Risks / Trade-offs

- [The GIF can't be re-recorded in this run (no Maps key, Playwright install fails)] → the coder stops at task 4.2 and reports it; the orchestrator brings it to the user. The code and copy can ship independently only by the user's decision.
- [A farm drawn with a hole in a tab opened before the deploy] → it stays in that browser session only (no server state) and is flagged by EUDR-8's validation; no migration.

## Migration Plan

None: no persisted state. Rollback is a revert.
