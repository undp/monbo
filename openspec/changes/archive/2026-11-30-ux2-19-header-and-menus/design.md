## Context

At HEAD 55532e5 (earlier changes of the batch may have moved lines; find each spot by its symbol):

- `components/reusable/Header/HeaderBar.tsx:13-34`: on the start page the `AppBar` is absolute,
  transparent, `color: "common.white"`, `data-variant="dark"`; elsewhere fixed and white with
  `color: theme.palette.text.primary`.
- `components/reusable/Header/index.tsx:51-56`: `CountryMenu` and `LanguageMenu` at the right.
- `components/reusable/CountryMenu.tsx:25-27`: `if (!selectedCountry || startPage) return null;`;
  `:40-44` the button's `color: "#3A3541"` (hard-coded, so it would be dark on the dark header);
  `:47-50` the name only from `sm` ("Narrow screens show only the pin: the flow header names the
  country"); `:72-76` `RestartAnalysisModal` with the hook's confirmation.
- `components/page/flow/FlowHeader.tsx:45-87`: a row with "Análisis en **{country}** ·
  Cambiar país" (`:56-73`, the link goes to `/`, the box at `opacity: 0.85`), the dev warning
  (`:74`) and the free-use note (`:75-86`, `opacity: 0.85`).
- `components/reusable/LanguageMenu.tsx:60-99`: an `IconButton`, then a `Popover` with a heading and
  a `Select` (three clicks); `:34-58` `handleChangeLanguage(locale)` sets the cookie and pushes the
  localized path.
- `components/page/landing/LandingHero.tsx:67-81`: the warning absolutely positioned at
  `top: { md: 76 }`, `right: { md: 24 }`; `:82-91` the hero's content column (`maxWidth: 1280`).
- `locales/es/common.json:21-25`: `language.select` "Idioma", `es` "Español", `en` "Inglés".
- `locales/es/flow.json:2-6`: `header.analysisIn`, `header.changeCountry`, `header.freeNote`.

## Goals / Non-Goals

**Goals:** the country in one place, always visible; one header with two variants; a one-click
language change; the warning inside the layout.

**Non-Goals:** new header variants; the stepper (ux2-18); table targets (ux2-12).

## Decisions

### 1. The country menu on every page, in the header's colour

- `CountryMenu` drops the `startPage` condition: `if (!selectedCountry) return null;`. The
  `useIsStartPage` import goes.
- The button's colour becomes `color: "inherit"`, so it is white on the dark header and the text
  colour on the white one (the `AppBar` sets both, `HeaderBar.tsx:23-33`). `HeaderBar` needs no
  change.
- The name shows on every width: the span loses `display: { xs: "none", sm: "inline" }` and gets
  `maxWidth: { xs: 96, sm: 200 }` with an ellipsis, so a long name can't push the header past a
  390 px screen. The pin icon stays.
- Choosing a country keeps going through `useCountryChange` (confirmation once an analysis
  exists). On the start page the pills and the header both call it; they read the same
  `selectedCountry`.

Rejected: a separate start-page country chip (two controls for one value).

### 2. The flow band without the country row

`FlowHeader` removes the "Análisis en … · Cambiar país" box and its imports (`Link`,
`PlaceOutlinedIcon`, `Trans`, `getCountryName`, `localizedPath`, `DataContext`). The row keeps the
dev warning and the free-use note, which drops `opacity: 0.85` and is drawn in solid
`FLOW_COLORS.white` on the band's dark gradient. `flow.json` loses `header.analysisIn` and `header.changeCountry` in both languages.

### 3. One language menu

`LanguageMenu` becomes an `IconButton` (named `common:language:select`, `aria-haspopup="menu"`,
`aria-expanded`, showing the `LanguageIcon` and the current code, `ES`/`EN`, as visible text)
that opens an MUI `Menu` with one `MenuItem` per language, named by its own name in its own
language (`lang="es"` "Español", `lang="en"` "English"), the current one `selected`. Picking one
calls the existing `handleChangeLanguage(locale)` and closes the menu; picking the current one
only closes it. New keys `common:language:nameEs` "Español" and `nameEn` "English", the same in
both locales (a language's own name); `language.es`/`language.en` stay for other uses.

Rejected: a toggle that flips between two languages (doesn't scale to a third, and a toggle
doesn't say what it will switch to).

### 4. The warning in the hero's column

`LandingHero` renders `{SHOW_TESTING_ENVIRONMENT_WARNING && <DevEnvWarning />}` as the first child
of the content column (`:82-91`), with `marginBottom: 2`, instead of the absolutely positioned box
of `:67-81`. On the stage pages it stays in the band's row (Decision 2).

## Data shape

N/A: no state changes; the country is still `DataContext.selectedCountry`.

## API contract

N/A: web only.

## Cross-stack wiring

N/A.

## Signal tracing

N/A: no signal.

## Failure modes

- No country selected (first visit to the start page): the header shows no selector, as today.
- A long country name on a phone: cut with an ellipsis; the full name is the button's text for
  assistive technologies through its label "País del análisis" plus the visible name.
- Picking the current language: the menu closes and nothing reloads.

## Risks / Trade-offs

- [The start page now has two ways to change the country] → both use the same hook and the same
  confirmation; the header's is the one that stays visible across the app.
- [Narrow header] → at 390 px: brand, menu button, pin + 96 px name and the language button; the
  manual check confirms no horizontal scroll.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `components/reusable/CountryMenu.tsx` | its test pins "hidden on the start page"; the colour was hard-coded for the white header only | `CountryMenu.test.tsx:37-42`; `CountryMenu.tsx:41`; `aad4caa` |
| `components/reusable/CountryMenu.test.tsx` | the start-page case flips | `CountryMenu.test.tsx:37-42` |
| `components/page/flow/FlowHeader.tsx` | ux2-18 edits the stepper in the same band; the dev warning keeps showing on stage pages | `FlowHeader.tsx:74`; `07b912f` |
| `components/page/flow/FlowHeader.test.tsx` | its first case pins the "Cambiar país" link; ux2-18 edits other cases | `FlowHeader.test.tsx:45-53` |
| `components/reusable/LanguageMenu.tsx` | the language change must keep the query string and strip any locale prefix | `LanguageMenu.tsx:46-52`; `aad4caa` |
| `components/reusable/LanguageMenu.test.tsx` (new) | `next/navigation` is the shared stub; assert `router.push` | `src/test/navigation.ts` |
| `components/page/landing/LandingHero.tsx` | the hero fills the viewport height (`6e982f5d`); the warning in the column must not push the steps off a 1366×768 screen | `landing-page` "Fits a 1366×768 screen and adapts to phones" |
| `locales/{es,en}/flow.json`, `locales/{es,en}/common.json` | parity and used-keys tests: remove the two flow keys only after their last use goes | `src/locales/locales.test.ts`, `src/locales/usedKeys.test.ts` |
