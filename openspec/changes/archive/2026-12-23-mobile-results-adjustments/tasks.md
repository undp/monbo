Groups 1–4 write disjoint files. Paths are relative to `apps/web/src/`. Every test runs with
`pnpm exec vitest run <path>` from `apps/web`. Each fix tripwire is observed red against the
pre-change tree before its fix. Each regression guard is falsified with its mutant through
`falsify.mjs` after the change. When a `--find` string is not unique in the final file, extend it
with surrounding code until it is.

## 1. Shallow search-param updates

Files: apps/web/src/utils/searchParams.ts, apps/web/src/utils/searchParams.test.ts, apps/web/src/components/reusable/inputs/SearchBar.tsx, apps/web/src/components/reusable/inputs/SearchBar.test.tsx, apps/web/src/components/reusable/inputs/SearchParamSelector.tsx, apps/web/src/components/reusable/SearchParamButton.tsx

- [x] 1.1 Add `replaceSearchParam(pathname, current, key, value)` in `utils/searchParams.ts`
  (design, Decision 1): it copies `current`, sets the key (or deletes it for `null` or `""`) and
  calls `window.history.replaceState(null, "", url)`. The URL is `pathname` alone when no param
  remains.
- [x] 1.2 Test `utils/searchParams.test.ts`: it sets a key and keeps the others, deletes on `""`
  and on `null`, and writes `pathname` without `?` when empty (spy on
  `window.history.replaceState`). Regression guard; mutant: `--find 'window.history.replaceState(' --replace 'window.history.pushState('`.
- [x] 1.3 `SearchBar`: the debounced write and the clear use `replaceSearchParam`. The clear
  cancels the pending debounce. A `lastWritten` ref gates the URL→field sync effect (Decision 2).
  The 300 ms debounce stays.
- [x] 1.4 Tests in `SearchBar.test.tsx`, with fake timers:
  - typing "Ana" then advancing 300 ms calls `window.history.replaceState` with
    `/territorial-analysis?search=Ana` and never `router.replace`. Fix tripwire; mutant:
    `--find 'replaceSearchParam(pathname, searchParams, "search", term)' --replace 'router.replace(pathname)'`
    (adapt to the final call).
  - typing "Bo" then pressing "Borrar la búsqueda" before 300 ms leaves no later write containing
    `search=Bo`. Fix tripwire; mutant: delete the `debouncedSearch.cancel()` line inside the clear
    handler.
  - after "An" is written, typing "Ana" and re-rendering with `setSearchParams({ search: "An" })`
    keeps the field at "Ana". Fix tripwire; mutant: remove the `lastWritten` comparison from the
    sync effect.
  - re-rendering with `setSearchParams({ search: "Zoe" })` from outside shows "Zoe". Regression
    guard; mutant: empty the sync effect body.
- [x] 1.5 `SearchParamSelector`: `handleOnChange` uses `replaceSearchParam` instead of
  `router.replace`.
- [x] 1.6 `SearchParamButton`: `router.push(url, { scroll: false })`.

## 2. Phone results list and section header

Files: apps/web/src/components/page/flow/FlowSection.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsSection.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsSection.test.tsx, apps/web/src/components/page/territorialAnalysis/ResultsMapSelector.tsx, apps/web/src/components/page/territorialAnalysis/ResultsMapSelector.test.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx

- [x] 2.1 `FlowSection`: an optional `actionSx` merged into the action wrapper. The default render
  is unchanged.
- [x] 2.2 `LayerResultsSection`: switch first in the DOM, then the control; the phone column and
  `row-reverse` from `sm` up; `actionSx` gives full width below `sm` (Decision 4).
- [x] 2.3 `ResultsMapSelector`: `width: { xs: "100%", sm: "auto" }` next to `minWidth: 210`.
- [x] 2.4 `LayerResultsTable`: drop `ResultsMapSelector`, `LayerResultChips` and their state from
  the phone `cardSummary`; `rows = filteredData`; remove the now-unused imports and hooks
  (Decision 3).
- [x] 2.5 Tests in `LayerResultsSection.test.tsx`:
  - "Ver en el mapa" and "Ver tabla" call `router.push(url, { scroll: false })`. Fix tripwire;
    mutant: `--find 'router.push(\`${pathname}?${params.toString()}\`, { scroll: false })' --replace 'router.push(\`${pathname}?${params.toString()}\`)'`.
  - in both views the switch precedes the control in document order
    (`compareDocumentPosition`). Fix tripwire; mutant: swap the two children back.
- [x] 2.6 Test in `ResultsMapSelector.test.tsx`: choosing "TMF" calls
  `window.history.replaceState` with `selectedMap=2` and never `router.replace`. Fix tripwire;
  mutant: in `SearchParamSelector`, replace the `replaceSearchParam(...)` call with
  `router.replace(pathname)`.
- [x] 2.7 `LayerResultsTable.test.tsx`:
  - remove "lists only the farms flagged by the chosen layer…" and "filters by the layer chosen in
    the map's selector";
  - add: at 375 px, 4 cards, no `combobox` and no group "Filtrar por resultado". Fix tripwire;
    mutant: restore `<ResultsMapSelector />` in `cardSummary`;
  - rename "hides the summary and the chips while a search…" to the summary only;
  - keep "keeps the table, without chips, from 600 px up" (regression guard).

## 3. Phone map view and farm detail

Files: apps/web/src/components/page/territorialAnalysis/MapView.tsx, apps/web/src/components/page/territorialAnalysis/MapView.test.tsx, apps/web/src/components/page/territorialAnalysis/FarmDetails.tsx, apps/web/src/components/page/territorialAnalysis/FarmDetails.test.tsx, apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 3.1 Add `territorialAnalysis:farmDetails.backToList`: es "Volver a la lista", en "Back to
  the list".
- [x] 3.2 `FarmDetails`: `layout?: "panel" | "page"`, default `"panel"`, unchanged. Row data is
  built without colons, and the panel appends ":". `"page"` renders the back button (≥ 44 px), the
  ID and producer, the layer alias with `LayerResultPill`, and the area, crop and configurable
  rows with the label above the value (Decision 6).
- [x] 3.3 `MapView`: a `sm` media query; the map area and legend become one shared JSX value. The
  phone branch puts the map first (with `mapRef`), then a panel without `maxHeight` or overflow
  showing either `FarmDetails layout="page"` or the search, chips and list. A list pick calls
  `revealElement(mapRef.current)`. From `sm` up nothing changes (Decision 5).
- [x] 3.4 Tests in `FarmDetails.test.tsx` (`layout="page"`):
  - the text order is "Volver a la lista", ID, producer, layer alias, pill text, "Área", area,
    "Tipo de cultivo", crop. Fix tripwire; mutant: render the panel markup for `"page"`.
  - no rendered label ends in ":". Fix tripwire; mutant: append ":" in the page layout.
  - "Volver a la lista" calls `onClose`. Fix tripwire; mutant: drop its `onClick`.
  - the existing panel tests stay green (regression guard; mutant: drop the ":" suffix in the
    panel).
- [x] 3.5 Tests in `MapView.test.tsx`:
  - at 375 px with `Element.prototype.scrollIntoView` stubbed, picking F04 removes the radiogroup
    "Polígonos" and the search, shows region "Detalle del polígono" with "Volver a la lista", and
    calls `scrollIntoView`. Fix tripwire; mutant: render the list next to the detail in the phone
    branch.
  - at 375 px the legend note precedes the radiogroup in document order. Fix tripwire; mutant:
    swap the map and panel in the phone branch.
  - at 375 px, with the flagged chip chosen, picking a farm then "Volver a la lista" shows the list
    with the same chip pressed. Regression guard; mutant: reset the chip in `closeDetail`.
  - at 375 px a click on the map's background (`mapProps.current.onBackgroundClick`) closes the
    detail. Regression guard; mutant: drop `onBackgroundClick` in the phone branch.
  - at 375 px the list's container does not compute `overflow-y: auto`. Fix tripwire; mutant: add
    `overflowY: "auto"` to it.
  - at 768 px picking F04 shows "Cerrar detalle" and keeps the radiogroup. Regression guard;
    mutant: use `down("md")` for the phone query.

## 4. Checks

Files: (none; read-only verification)

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` are green,
  including `locales.test.ts`, `typeScale.test.ts` (only 12/14/16 px sizes used) and
  `focusRing.test.tsx` (no `outline` written).
- [ ] 4.2 Manual check, which jsdom cannot cover, listed for the PR's manual steps:
  - at 375 px, typing and clearing the search keep the scroll;
  - the header order in both views;
  - the map comes first, and picking a farm scrolls to it;
  - the detail fits with no inner scroll and no element beyond 375 px;
  - at 768 and 1280 px, nothing changed.
