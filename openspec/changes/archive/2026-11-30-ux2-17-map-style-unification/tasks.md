Groups 1, 2 and 3 are mutually disjoint in files; groups 2 and 3 import what group 1 adds. Mutant
commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`; each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use
the equivalent single-site edit and record it in your report. Tests are written first; a fix
tripwire is observed red against the tree before its fix.

## 1. One module for map colours

Files: apps/web/src/config/mapStyles.ts, apps/web/src/config/mapStyles.test.ts, apps/web/src/config/theme.ts

- [x] 1.1 `mapStyles.test.ts` (new). Fix tripwires (red pre-change: the module doesn't exist):
      a) every colour of `MAP_FARM_COLOR` and `MAP_NEIGHBOUR_COLORS` has
         `getContrastRatio(color, MAP_HALO_COLOR) >= 4.5` (from `@mui/material/styles`);
      b) none of them is `#ffff33` or `#ff33cc` (case-insensitive), and the farm colour is not
         among the neighbours;
      c) `mapColorAt(0)` is `MAP_FARM_COLOR`, `mapColorAt(1)` the first neighbour, and
         `mapColorAt(MAP_NEIGHBOUR_COLORS.length + 1)` the first neighbour again;
      d) `haloOptions()` is not clickable and has a lower `zIndex` than `shapeOptions("#fff")`, whose
         `fillOpacity` is `0` without `fill` and `MAP_FILL_OPACITY` with it.
      Mutants:
      `--file apps/web/src/config/mapStyles.ts --find '"#4dd0e1", ' --replace '"#FF33CC", ' --test apps/web/src/config/mapStyles.test.ts`;
      `--file apps/web/src/config/mapStyles.ts --find '(index - 1) % MAP_NEIGHBOUR_COLORS.length' --replace 'index % MAP_NEIGHBOUR_COLORS.length' --test apps/web/src/config/mapStyles.test.ts`;
      `--file apps/web/src/config/mapStyles.ts --find 'clickable: false, zIndex: 1,' --replace 'clickable: true, zIndex: 3,' --test apps/web/src/config/mapStyles.test.ts`.
- [x] 1.2 `mapStyles.ts` (new): Decision 1.
- [x] 1.3 `theme.ts`: remove `baseMapColor`, `issueMapColor` and `multipleObjectsMapColors`.

## 2. The map draws a halo and defaults to satellite

Files: apps/web/src/components/reusable/Map.tsx, apps/web/src/components/reusable/Map.test.tsx, apps/web/src/components/reusable/MapSwatch.tsx

- [x] 2.1 `Map.test.tsx`: stub `google.maps.Polygon` (records `setOptions`, `setPaths`, `setMap`,
      `addListener`) and render `<MapPolygon part={square} color="#4dd0e1" />` inside a
      `GoogleMapsContext` with a fake map. Fix tripwire (red pre-change: one polygon, weight 2):
      two polygons are put on the map; one with `strokeColor` `MAP_HALO_COLOR`, `clickable: false`
      and `zIndex: 1`, the other with `strokeColor` `#4dd0e1` and `strokeWeight` `3`; unmounting
      removes both (`setMap(null)`). Mutant:
      `--file apps/web/src/components/reusable/Map.tsx --find 'halo.setMap(map);' --replace '' --test apps/web/src/components/reusable/Map.test.tsx`.
- [x] 2.2 `Map.tsx`: Decisions 2 and 3 (default `"satellite"`, halo for polygons and circles,
      `MapPolygon` export).
- [x] 2.3 `MapSwatch.tsx` (new): Decision 4's dot.

## 3. The modals and the results map use the module

Files: apps/web/src/components/page/polygonsValidation/BasePolygonModal.tsx, apps/web/src/components/page/polygonsValidation/PolygonDetailModal.tsx, apps/web/src/components/page/polygonsValidation/PolygonDetailModal.test.tsx, apps/web/src/components/page/polygonsValidation/FarmOverlapsModal.tsx, apps/web/src/components/page/polygonsValidation/GeometryInconsistencyModal.tsx, apps/web/src/components/page/territorialAnalysis/SelectedPolygonsMap.tsx, apps/web/src/components/page/territorialAnalysis/SelectedPolygonsMap.test.tsx

- [x] 3.1 `PolygonDetailModal.test.tsx` (new): mock `@/components/reusable/Map` to record its
      props; render the modal for a polygon farm inside `DataContext` and i18n. Fix tripwire (red
      pre-change: road map, yellow, no fill): the map gets `mapType` `"satellite"`, and the farm's
      object has `color` `MAP_FARM_COLOR` and `fill: true`. Mutants:
      `--file apps/web/src/components/page/polygonsValidation/BasePolygonModal.tsx --find 'mapType="satellite"' --replace 'mapType="roadmap"' --test apps/web/src/components/page/polygonsValidation/PolygonDetailModal.test.tsx`;
      `--file apps/web/src/components/page/polygonsValidation/PolygonDetailModal.tsx --find 'const FARM_STYLE = { color: MAP_FARM_COLOR,' --replace 'const FARM_STYLE = { color: "#FFFF33",' --test apps/web/src/components/page/polygonsValidation/PolygonDetailModal.test.tsx`.
- [x] 3.2 `SelectedPolygonsMap.test.tsx`: fix tripwire (red pre-change: `"yellow"`): every map
      object's `color` is `MAP_FARM_COLOR`. Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/SelectedPolygonsMap.tsx --find 'const FARM_STYLE = { color: MAP_FARM_COLOR }' --replace 'const FARM_STYLE = { color: "yellow" }' --test apps/web/src/components/page/territorialAnalysis/SelectedPolygonsMap.test.tsx`.
- [x] 3.3 Decision 4 in `PolygonDetailModal`, `FarmOverlapsModal`, `GeometryInconsistencyModal`
      and `SelectedPolygonsMap`; the legend dots become `MapSwatch`; `BasePolygonModal` passes
      `mapType="satellite"`. The existing `ValidationResultsTable.test.tsx` cases
      that open these modals stay green.

## 4. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 4.1 With `pnpm dev` and a real Maps key, the orchestrator opens a farm's detail, an
      overlap and a geometry error in stage 1, and the stage 2 map: satellite everywhere, the
      farm readable on forest and on fields, the list dots matching the map. It records the result
      in the PR. The coder ticks this once the hand-off is in its report.

## 5. Check

- [ ] 5.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.
- [x] 5.2 `git grep -n "baseMapColor\|multipleObjectsMapColors\|issueMapColor" apps/web/src`
      returns nothing.
- [x] 5.3 `openspec validate ux2-17-map-style-unification --strict` passes.
