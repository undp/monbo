## Why

Stage 2's results on a phone are hard to use. Every keystroke in the search, and its clear
button, scroll the page back to the top. In the list view, a layer selector under the summary
drives chips that add nothing for the typical phone user, who checks one drawn parcel. In the map
view, choosing a farm squeezes its detail and the farm list into a 320 px panel with two nested
scrolls, above a map that is then off screen.

## What Changes

- Updating `?search=` (typing, clearing) and `?selectedMap=` (the layer selector) keeps the page
  where it is and no longer refetches the server page; the field keeps what the user typed. Applies
  to every `SearchBar` (stage 2 table and map, stage 3 list).
- "Ver en el mapa" / "Ver tabla" keep the scroll position instead of jumping to the top.
- On a phone (< 600 px), the section's header shows the view switch first and the view's control
  (search, or the layer selector on the map) under it at full width. Desktop unchanged.
- On a phone, the results list (cards) loses the layer selector and the result chips: the summary,
  the search and the cards remain. **Removes** the per-layer chip filter on phones.
- On a phone, the map view shows the map first; under it, either the farm list or the chosen
  farm's detail, never both, with no inner scroll. The detail opens with "Volver a la lista",
  then the farm's ID and producer, the chosen layer's result as a pill, and its fields with the
  label above the value. Choosing a farm in the list scrolls the map into view. Desktop and
  tablet (≥ 600 px) unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `territorial-analysis`: the phone card list drops the layer selector and chips; the section's
  header order on a phone; the map view on a phone (map first, list or detail, detail layout);
  the view switch keeps the scroll position.
- `interface-style`: a search field and a search-param selector update the URL without moving the
  page or losing typed text.

## Impact

- Web only (`apps/web/src`): `SearchBar`, `SearchParamSelector`, `SearchParamButton`,
  `LayerResultsSection`, `LayerResultsTable`, `ResultsMapSelector`, `MapView`, `FarmDetails`,
  one new i18n key in `es` and `en`, and their tests.
- No API, contract, environment variable or dependency change.
- Stage 3's search (`ReportFarmList`) gets the scroll fix through the shared `SearchBar`.

## Non-goals

- No change on tablet or desktop layouts (≥ 600 px), including the farm detail in the side panel.
- No filter replacing the removed chips (no tappable summary rows, no "any layer" chips).
- The detail shows only the chosen layer's result, not every layer.
- No bottom sheet or full-screen map on phones.
- Stage 1's validation tabs (`useValidationTab`) already keep the scroll and are not touched.
