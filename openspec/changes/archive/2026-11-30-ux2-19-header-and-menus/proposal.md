## Why

The audit (MB-04, MB-10, MB-14, MB-55) found the header inconsistent and fiddly: the start page
hides the country while the stage pages show it twice (in the header and in the flow band's
"Análisis en Colombia · Cambiar país", whose link is a 76×20 px target that leaves the flow); the
language menu takes three clicks (an icon, a popover, then a select); and the testing-environment
warning floats at the top right of the start page, outside the grid.

## What Changes

- The header keeps two variants (dark over the start page's hero, white elsewhere) and shows the
  selected country in both, on every page, also on phones (MB-04).
- The flow band drops "Análisis en {country} · Cambiar país"; the country lives only in the header,
  whose menu changes it with the existing confirmation (MB-04, MB-55). The band's free-use note is
  drawn without opacity.
- The language control opens one menu with "Español" and "English"; one click picks a language
  (MB-10).
- On the start page the testing-environment warning is part of the hero's content column, aligned
  with it, not absolutely positioned (MB-14).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-page`: the dark header shows the country selector.
- `country-selection`: the header's selector is on every page, the start page included.
- `analysis-flow-stages`: the flow header no longer names the country nor links to change it.
- `site-navigation`: the narrow-screen header keeps the country selector on the start page too,
  and the language menu is a single menu.

## Impact

- Web only: `components/reusable/CountryMenu.tsx`, `components/reusable/LanguageMenu.tsx`,
  `components/page/flow/FlowHeader.tsx`, `components/page/landing/LandingHero.tsx`, tests and
  `locales/{es,en}/{flow,common}.json`.

## Non-goals

- A third header variant, or moving the navigation links.
- Other small targets (the tables' sortable headers): `ux2-12-results-table-page-scroll`.
- The stepper itself: `ux2-18-stepper-and-navigation`.
