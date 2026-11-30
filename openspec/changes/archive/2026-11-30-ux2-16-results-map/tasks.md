Groups 1 to 4 are mutually disjoint in files; group 4 uses what groups 2 and 3 add (the
`layerOpacity` and `onBackgroundClick` props, `FarmDetails` and its texts). New text sizes use only
the type scale's `FONT_SIZE` values (`config/typeScale.ts`, from ux2-01). Mutant commands run from the
repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`; each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use
the equivalent single-site edit and record it in your report. Tests are written first; a fix
tripwire is observed red against the tree before its fix.

## 1. Fit the map once it has a size, and open on the country

Files: apps/web/src/components/reusable/Map.tsx, apps/web/src/components/reusable/Map.test.tsx

- [x] 1.1 `Map.test.tsx` (new). Stub `google.maps.LatLngBounds` (records `extend`/`union`),
      `google.maps.Circle` (`getBounds` returns a bounds stub) and `ResizeObserver` (keeps its
      callback and its observed element) with `vi.stubGlobal`. A fake map
      `{ fitBounds: vi.fn(), getDiv: () => div }` where `div` is a `document.createElement("div")`
      whose `clientWidth`/`clientHeight` are set with `Object.defineProperty`. Render
      `<GoogleMapsContext.Provider value={{ map }}><AutoZoomMap objects={[polygon F01]} /></…>`.
      a) fix tripwire (red pre-change: it fits at mount against a 0×0 div): with the div at 0×0,
         `fitBounds` is not called; after setting it to 800×600 and calling the observer's
         callback, `fitBounds` is called once; calling the callback again at 900×600 leaves it at
         one call. Mutant:
         `--file apps/web/src/components/reusable/Map.tsx --find 'if (!hasSize(map)) return;' --replace '' --test apps/web/src/components/reusable/Map.test.tsx`
         and a second mutant for the observer:
         `--file apps/web/src/components/reusable/Map.tsx --find 'observer.observe(map.getDiv());' --replace '' --test apps/web/src/components/reusable/Map.test.tsx`.
      b) regression guard: with an 800×600 div, re-rendering with the same ids doesn't fit again,
         and with a new id it does. Mutant:
         `--file apps/web/src/components/reusable/Map.tsx --find 'if (isEqual(previousObjectsRef.current, objsIds)) return;' --replace '' --test apps/web/src/components/reusable/Map.test.tsx`.
- [x] 1.2 `Map.tsx`: Decision 1 (`hasSize`, the observer effect, latest objects in a ref, named
      export of `AutoZoomMap`) and Decision 2 (optional `defaultBounds` prop). `BasePolygonModal`
      needs no edit.

## 2. Outlines, the country's box and the layer's opacity

Files: apps/web/src/components/page/territorialAnalysis/SelectedPolygonsMap.tsx, apps/web/src/components/page/territorialAnalysis/SelectedPolygonsMap.test.tsx, apps/web/src/components/page/territorialAnalysis/LayerTilesOverlay.tsx, apps/web/src/components/page/territorialAnalysis/LayerTilesOverlay.test.tsx

- [x] 2.1 `LayerTilesOverlay.test.tsx`: add `setOpacity = vi.fn()` to `FakeImageMapType`.
      a) fix tripwire (red pre-change: no `opacity` option): the overlay is built with
         `options.opacity === 0.5`. Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/LayerTilesOverlay.tsx --find 'opacity = LAYER_TILE_OPACITY' --replace 'opacity = 1' --test apps/web/src/components/page/territorialAnalysis/LayerTilesOverlay.test.tsx`.
      b) fix tripwire (red pre-change: no prop): re-rendering with `opacity={0.8}` keeps the same
         overlay object (one overlay, `toBe` the first) and calls its `setOpacity` with `0.8`.
         Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/LayerTilesOverlay.tsx --find 'overlayRef.current?.setOpacity?.(opacity);' --replace '' --test apps/web/src/components/page/territorialAnalysis/LayerTilesOverlay.test.tsx`.
      c) regression guard: the four existing cases stay green unchanged (including both
         disabled-API cases).
- [x] 2.2 `SelectedPolygonsMap.test.tsx`: replace the `Map` mock with one that records its props.
      Remove the two detail-card cases (they move to `FarmDetails.test.tsx`, task 4.1).
      a) fix tripwire (red pre-change: hard-coded center, no prop): with `selectedCountry: "CO"`,
         the map gets `defaultBounds` equal to `getCountryBounds("CO")` and no `center`. Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/SelectedPolygonsMap.tsx --find 'defaultBounds={getCountryBounds(selectedCountry)}' --replace 'defaultBounds={null}' --test apps/web/src/components/page/territorialAnalysis/SelectedPolygonsMap.test.tsx`.
      b) fix tripwire (red pre-change: the chosen farm is filled): with `selectedPolygonIdAtMap`
         set to a polygon farm, no map object has a truthy `fill`. Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/SelectedPolygonsMap.tsx --find 'type: "polygon",' --replace 'type: "polygon", fill: true,' --test apps/web/src/components/page/territorialAnalysis/SelectedPolygonsMap.test.tsx`.
      c) fix tripwire: the `layerOpacity` prop reaches `LayerTilesOverlay` (mock it to record its
         props): `layerOpacity={0.3}` → `opacity` `0.3`. Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/SelectedPolygonsMap.tsx --find '<LayerTilesOverlay opacity={layerOpacity} />' --replace '<LayerTilesOverlay />' --test apps/web/src/components/page/territorialAnalysis/SelectedPolygonsMap.test.tsx`.
- [x] 2.3 `LayerTilesOverlay.tsx`: Decision 3 (prop, constant, ref, opacity effect).
- [x] 2.4 `SelectedPolygonsMap.tsx`: Decisions 2, 4 and 6 on its side (country box from
      `DataContext`, no `fill`, no detail card, `layerOpacity` and `onBackgroundClick` props).

## 3. The farm's detail in the side panel

Files: apps/web/src/components/page/territorialAnalysis/FarmDetails.tsx, apps/web/src/components/page/territorialAnalysis/FarmDetails.test.tsx, apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 3.1 Add to both locales: `mapLegendHide` "Ocultar leyenda" / "Hide legend",
      `mapLegendShow` "Mostrar leyenda" / "Show legend", `layerOpacity` "Opacidad de la capa" /
      "Layer opacity", `farmDetails.title` "Detalle del polígono" / "Polygon details",
      `farmDetails.close` "Cerrar detalle" / "Close details".
- [x] 3.2 `FarmDetails.test.tsx` (new), written before 3.3 with the setup the old
      `SelectedPolygonsMap.test.tsx:20-46` used. Regression guards (the behaviour existed in the
      card): the section "Detalle del polígono" shows "1,23 ha" for an area of 12345 m², and "—"
      for `-1`; "Cerrar detalle" calls `onClose`. Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/FarmDetails.tsx --find 'formatArea(farm.polygon.area, i18n.language)' --replace 'String(farm.polygon.area)' --test apps/web/src/components/page/territorialAnalysis/FarmDetails.test.tsx`.
- [x] 3.3 `FarmDetails.tsx` (new): Decision 6, its texts in `FONT_SIZE` sizes.

## 4. The map view: legend, slider, detail and the list's first row

Files: apps/web/src/components/page/territorialAnalysis/MapView.tsx, apps/web/src/components/page/territorialAnalysis/MapView.test.tsx, apps/web/src/components/page/territorialAnalysis/FarmsList.tsx

- [x] 4.1 `MapView.test.tsx`: make the `SelectedPolygonsMap` mock record its last props.
      a) fix tripwire (red pre-change: "Todos (1)"): with the default filter, the radiogroup's first
         radio is named "Con deforestación (1)". Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/MapView.tsx --find 'allLabel={shownLabel}' --replace 'allLabel={t("common:all")}' --test apps/web/src/components/page/territorialAnalysis/MapView.test.tsx`.
      b) fix tripwire: "Ocultar leyenda" has `aria-expanded="true"`; pressing it hides the
         satellite disclaimer and shows "Mostrar leyenda" with `aria-expanded="false"`. Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/MapView.tsx --find '{legendOpen && (' --replace '{true && (' --test apps/web/src/components/page/territorialAnalysis/MapView.test.tsx`.
      c) fix tripwire: the slider "Opacidad de la capa" starts at 0.5 and the mock received
         `layerOpacity` 0.5; after `fireEvent.change` of its input to 0.8 the mock received 0.8.
         Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/MapView.tsx --find 'layerOpacity={opacity}' --replace 'layerOpacity={0.5}' --test apps/web/src/components/page/territorialAnalysis/MapView.test.tsx`.
      d) fix tripwire: choosing F04 in the list shows the region "Detalle del polígono" with "F04";
         "Cerrar detalle" removes it and the list's first radio is checked again. Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/MapView.tsx --find '{selectedFarm && (' --replace '{false && (' --test apps/web/src/components/page/territorialAnalysis/MapView.test.tsx`.
      e) regression guard: every existing case stays green, including the map box's base height
         (`:197-213`) read through the legend's `parentElement`.
- [x] 4.2 `FarmsList.tsx`: Decision 7 (`allLabel`), doc comment updated.
- [x] 4.3 `MapView.tsx`: Decisions 3 (state and slider), 5 (legend) and 6 (detail, closing).

## 5. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 5.1 jsdom has no layout nor Google Maps. After the commit, the orchestrator opens the map
      view with `pnpm dev` at 1366×768 and 390×844 with a real key: the farms are framed on
      opening; the red layer lets the satellite and the outlines show; the slider changes it;
      the legend folds; the detail shows in the side panel. It records the result in the PR. The
      coder ticks this once the hand-off is in its report.

## 6. Check

- [ ] 6.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass
      (`src/locales/locales.test.ts`, `src/locales/usedKeys.test.ts` and the type-scale guard
      included).
- [x] 6.2 `openspec validate ux2-16-results-map --strict` passes.
