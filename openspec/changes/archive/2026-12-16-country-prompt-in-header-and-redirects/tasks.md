Paths are relative to `apps/web/src/`. Needs `explicit-country-on-start-page` applied first.
Groups 1, 2 and 3 write disjoint files.

Mutants run from the repository root with
`node "$HOME/.inventures-pipeline/current/runtime/falsify.mjs" --file <path> --find <literal> --replace <literal> --test <test path>`.
If formatting changed a literal, use the literal as it is in the file, on one line.

## 1. No country selector on the start page

Files: apps/web/src/components/reusable/Header/HeaderNavigation.tsx, apps/web/src/components/reusable/Header/HeaderNavigation.test.tsx, apps/web/src/components/reusable/CountryMenu.tsx, apps/web/src/components/reusable/CountryMenu.test.tsx

- [x] 1.1 `HeaderNavigation` also returns `null` on the start page (design decision 1). Update its comment and `CountryMenu`'s.
- [x] 1.2 Test in `HeaderNavigation.test.tsx`: no selector on `/`, `/en` and `/es`. Fix tripwire. Mutant in `HeaderNavigation.tsx`: `--find "useIsStartPage()"` `--replace "false"`. The existing case on `/en/polygons-validation` is the regression guard; add `/documentation` to it.
- [x] 1.3 In `CountryMenu.test.tsx`, remove "shows the selected country on the start page (%s)": the menu no longer decides it, and the header never mounts it there.

## 2. "Análisis" without a country

Files: apps/web/src/components/reusable/Header/MainNavigation.tsx, apps/web/src/components/reusable/Header/MainNavigation.test.tsx

- [x] 2.1 Intercept the click as in design decision 2, with one handler shared by the bar and the menu.
- [x] 2.2 Test in `MainNavigation.test.tsx`: on `/` and `/en` without a country, clicking "Análisis" prevents the navigation and calls `setCountryPromptOpen(true)`, from the bar and from the narrow menu, which also closes. To see the prevention, mock `next/link` in this file as a plain `<a>` that passes its props, so `fireEvent.click` returns `false` only when the handler prevented it. Fix tripwire. Mutant in `MainNavigation.tsx`: `--find "event.preventDefault()"` `--replace "void event"`.
- [x] 2.3 Regression guards in the same file: nothing is intercepted with a country selected, on `/documentation` without a country, with `countryHydrated: false`, with a Ctrl, Cmd, Shift or Alt click, or on "Inicio" and "Metodología". Mutant: `--find "countryHydrated && !selectedCountry"` `--replace "!selectedCountry"`.

## 3. The redirect explains itself

Files: apps/web/src/components/reusable/RequireCountry.tsx, apps/web/src/components/reusable/HomeRedirects.test.tsx

- [x] 3.1 Call `setCountryPromptOpen(true)` with the redirect (design decision 3). Update the component's comment.
- [x] 3.2 Test in `HomeRedirects.test.tsx`: the redirect also asks for the explanation. Fix tripwire. Mutant in `RequireCountry.tsx`: `--find "setCountryPromptOpen(true)"` `--replace "setCountryPromptOpen(false)"`.
- [x] 3.3 Regression guards in the same file: before hydration, and with a country, it neither redirects nor asks. Mutant: `--find "if (countryHydrated && !selectedCountry)"` `--replace "if (!selectedCountry)"`.

## 4. Checks

Files: apps/web/src/components/reusable/Header/MainNavigation.tsx

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` pass. Done when the four exit 0.
