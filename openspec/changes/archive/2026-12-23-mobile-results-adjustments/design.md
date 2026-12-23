## Context

Stage 2's results (`/territorial-analysis`) were fitted to phones in PR #313. A review on a phone
found four problems:

- **Search jumps to the top.** `SearchBar` writes `?search=` with `router.replace(url)` without
  `{ scroll: false }` (`apps/web/src/components/reusable/inputs/SearchBar.tsx:51`), and so does
  its clear button (`SearchBar.tsx:76`). Next's App Router scrolls on every such navigation.
  `SearchParamSelector` does the same (`apps/web/src/components/reusable/inputs/SearchParamSelector.tsx:46`),
  and `SearchParamButton` uses `router.push(url)` (`apps/web/src/components/reusable/SearchParamButton.tsx:25`).
  The repo already uses the fix elsewhere: `useValidationTab.ts:28` passes `{ scroll: false }`.
- **The page refetches on every search.** The page is a server component that reads
  `searchParams` (`apps/web/src/app/[locale]/territorial-analysis/page.tsx:25`), so each
  `router.replace` refetches it from the server. When the response lands, `SearchBar`'s effect
  (`SearchBar.tsx:37`) copies the URL's term back into the field. On a slow network that term can
  be older than what the user has typed since. The page only reads `view`
  (`page.tsx:25`); no server page reads `search` or `selectedMap`.
- **The phone list has a selector that makes no sense.** The phone card list renders
  `ResultsMapSelector` and `LayerResultChips` under the summary
  (`apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx:365-378`), with the chip
  state at `LayerResultsTable.tsx:101-147`.
- **The phone map detail is cramped.** On a phone `MapView` stacks the panel above the map
  (`apps/web/src/components/page/territorialAnalysis/MapView.tsx:107`). The panel is capped at
  320 px (`MapView.tsx:115`) and holds the search, the chips, `FarmDetails` (`MapView.tsx:141`,
  itself capped at 60 % with its own scroll, `FarmDetails.tsx:98-99`) and the list with its own
  scroll (`MapView.tsx:146`). The map is below (`MapView.tsx:163`), off screen once a farm is
  chosen.

The user's decisions (2026-12-23): remove both the selector and the chips from the phone list (no
replacement filter); redesign the detail on phones only; show only the chosen layer; keep the
scroll position when switching views.

## Goals / Non-Goals

**Goals:**

- The search, its clear button and the map's layer selector update the URL without moving the
  page, without a server round-trip and without losing typed text.
- "Ver en el mapa" / "Ver tabla" keep the scroll position.
- On a phone: the view switch above the view's control in the section header; no layer selector
  or chips in the card list; in the map view, the map first and, under it, the list or the detail.

**Non-Goals:**

- Layout changes at 600 px or wider: tablet and desktop keep the current header row, side panel,
  `FarmDetails` look and "Cerrar detalle".
- A filter that replaces the removed chips.
- Showing every layer's result in the detail.
- A bottom sheet or full-screen map.
- Stage 1's validation tabs (`useValidationTab.ts:28`), which already keep the scroll.

## Decisions

### 1. Shallow URL updates through `window.history.replaceState`

A new helper `replaceSearchParam(pathname, current, key, value)` in
`apps/web/src/utils/searchParams.ts` copies `current` (a `URLSearchParams`), sets `key` to
`value` (or deletes it when `value` is `null` or `""`), and calls
`window.history.replaceState(null, "", url)`. `SearchBar` (typing, after its 300 ms debounce, and
clearing) and `SearchParamSelector` use it instead of `router.replace`. Since Next 14.1 (the app is
on 16.5.1, `apps/web/package.json`), native `pushState`/`replaceState` sync with `useSearchParams`
without fetching the page. A history update never scrolls.

- *Alternative: `router.replace(url, { scroll: false })`.* This fixes the jump but keeps the
  server round-trip and the stale overwrite. Rejected for `search` and `selectedMap`.
- *`SearchParamButton` keeps `router.push`*, with `{ scroll: false }`, because the server page
  reads `view` (`page.tsx:25`) and needs the round-trip. It must stay a history entry, so the back
  button returns to the other view.

### 2. The field is the source of truth while typing

`SearchBar` keeps a ref holding the last term it wrote to the URL. The effect that syncs the
field from the URL (`SearchBar.tsx:37`) overwrites the field only when the URL's term differs from
that ref, which means the change came from outside (back button, another component). The clear
button also cancels a pending debounced write; today a write still pending when the user clears
re-adds the old term after 300 ms.

### 3. The phone list keeps only the summary and the cards

`cardSummary` (`LayerResultsTable.tsx:365`) keeps `LayerResultsSummary` and drops
`ResultsMapSelector` and `LayerResultChips`. The chip state and the per-layer grouping
(`LayerResultsTable.tsx:101-147`), and the imports used only by them, are removed. `rows` becomes
`filteredData`. `isPhone` is removed if nothing else uses it.

### 4. Header order: DOM order follows the phone

In `LayerResultsSection`, the action box renders the `SearchParamButton` first and the control
(the search, or `ResultsMapSelector`) second. Its style:

- below `sm`: `flexDirection: "column"` and `alignItems: "stretch"`, with the button
  `alignSelf: "flex-end"`;
- from `sm` up: `flexDirection: "row-reverse"`, so the desktop row still reads control then switch.
  In `row-reverse` the main axis starts at the right, so the box uses `justifyContent: "flex-start"`
  to stay right-aligned.

`FlowSection` gains an optional `actionSx` prop, merged into its action wrapper
(`FlowSection.tsx:68`), so `LayerResultsSection` can give the wrapper `width: { xs: "100%", sm: "auto" }`.
The search's `minWidth: { xs: "100%", sm: 280 }` stays. `ResultsMapSelector` takes
`width: { xs: "100%", sm: "auto" }` next to its `minWidth: 210` (`ResultsMapSelector.tsx:66-67`).

- *Alternative: CSS `order` or `column-reverse` on phones.* The look would be the same, but focus
  and screen-reader order would contradict what a phone user sees. The phone is the target of this
  change, so its DOM order wins. On desktop, keyboard focus now reaches the switch before the
  search, which is acceptable.

### 5. Phone map view: a separate branch in `MapView`

`MapView` reads `useMediaQuery(theme.breakpoints.down("sm"))`. Below `sm` it renders something
different, which `docs/onboarding.md` §3.3 "Phones" allows:

```
<column>
  <map area, 360 px, ref=mapRef>  (SelectedPolygonsMap + legend, the same JSX as today)
  <panel, no maxHeight, no overflow>
    selectedFarm ? <FarmDetails layout="page" onClose={closeDetail} />
                 : <SearchBar/> <LayerResultChips/> <FarmsList/>
```

The map area and its legend become one JSX value shared by both branches, so nothing is
duplicated. Picking a farm in the list on a phone calls `revealElement(mapRef.current)`
(`apps/web/src/utils/scroll.ts:2`), which scrolls smoothly unless the user asked for reduced
motion. A tap on the map does not scroll. `closeDetail`, the chip state and the selection logic
are unchanged, so "Volver a la lista" returns to the same chip, and the search comes back from the
URL. From `sm` up the current tree is unchanged. Between 600 and 900 px the panel stays above the
map, capped at 320 px, as before.

### 6. `FarmDetails` gets a `layout` prop

The prop is `layout?: "panel" | "page"` and defaults to `"panel"`, which renders exactly today's
markup (labels with ":", the ✕ "Cerrar detalle" button). `"page"` renders, inside the same
`section` named "Detalle del polígono":

1. a text `Button` with a back-arrow icon, "Volver a la lista" (new key
   `territorialAnalysis:farmDetails.backToList`, en "Back to the list"), `minHeight: 44`, calling
   `onClose`;
2. the ID (blue, 600) and the producer;
3. the layer's short name (`useSelectedMap().alias`) and `LayerResultPill`, with the same props the
   table cell passes (`LayerResultsTable.tsx`, the layer column's `render`);
4. the area, crop type and configurable-field rows, each with a 12 px muted label over a 14 px value
   and links kept as today.

The row data is built once without colons; the panel layout appends ":" when it renders, so its
output is unchanged.

- *Alternative: reuse `LayerResultCard` for every layer.* Rejected: the user chose only the
  selected layer.

### Data shape / API contract / cross-stack wiring

N/A: web-only presentation and URL handling. No API route, model, `openapi.json`,
`schema.d.ts`, environment variable or dependency changes.

### Signal tracing

N/A: the change introduces no marker, verdict or state consumed by another pipeline stage.

### Size

There are about 10 production files plus their tests beside them, roughly 19 paths, over the
planner's 15-file guide. The user asked for a single change. The edits are small and share one
review surface (stage 2 on a phone), and the tests sit next to each file, which doubles the count.

## Hazards (per touched file)

- `components/reusable/inputs/SearchBar.tsx`: shared with stage 3 (`ReportFarmList.tsx:265`),
  whose spec requires that typing "stay as responsive as today" (`openspec/specs/report-generation/spec.md:299-300`).
  The 300 ms debounce must be kept. Last touched in #285.
- `components/reusable/inputs/SearchParamSelector.tsx`: its only user is `ResultsMapSelector`.
  `useSelectedMap` reads `selectedMap` from `useSearchParams` (`hooks/useSelectedMapName.ts:11-16`),
  so it must keep updating after a shallow write. No known hazard otherwise.
- `components/reusable/SearchParamButton.tsx`: its only user is `LayerResultsSection.tsx:56`. It
  must stay `push` (history entry) because the server page reads `view`.
- `components/page/flow/FlowSection.tsx`: used by about 14 sections. The new prop is optional and
  must leave the default render unchanged.
- `components/page/territorialAnalysis/LayerResultsSection.tsx`: its tests assert
  `router.push("/territorial-analysis?view=map")` (`LayerResultsSection.test.tsx:46`) and must
  expect the `{ scroll: false }` argument. Added in #313.
- `components/page/territorialAnalysis/ResultsMapSelector.tsx`: after this change it renders only
  in the section header (map view). No known hazard.
- `components/page/territorialAnalysis/LayerResultsTable.tsx`: the phone chips came in #313. Two
  tests pin them (`LayerResultsTable.test.tsx:528-557`) and must be removed, not adapted. The
  desktop footer and filters must not change.
- `components/page/territorialAnalysis/MapView.tsx`: the "definite height below md" test reads the
  base `xs` rule (`MapView.test.tsx:414-429`) at the default 1024 px width. It must keep passing
  for the non-phone branch, since tablets still need the 360 px map. Touched in #313, #291 and
  #286.
- `components/page/territorialAnalysis/FarmDetails.tsx`: its tests pin the panel labels with ":"
  (`FarmDetails.test.tsx:66-69`), configurable fields (#254) and not-assessable farms (#223); the
  panel layout must keep them all.
- `locales/es/territorialAnalysis.json`, `locales/en/territorialAnalysis.json`: the parity test
  (`src/locales/locales.test.ts`) fails on a key in one locale only.

## Risks / Trade-offs

- [Native history API outside Next's router] → Next documents and supports it since 14.1. Tests
  spy `window.history.replaceState` and assert that `router.replace` is no longer called.
- [jsdom cannot render layout] → Tests assert DOM order, the presence or absence of elements, and
  `@media` rules where the existing tests already do. The look at 375 px is a manual check in the
  PR.
- [Desktop focus order changes (switch before search)] → Accepted; see Decision 4.
- [A layout switch on resize across 600 px remounts the map] → Acceptable: only one breakpoint is
  crossed, and selection state lives in `MapView`.

## Migration Plan

None. Ships with the web on the next deploy; rollback is a revert.

## Open Questions

None.
