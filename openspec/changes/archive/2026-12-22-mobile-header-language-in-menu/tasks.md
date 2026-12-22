## 1. Shared language change

Globs: apps/web/src/hooks/useChangeLanguage.ts, apps/web/src/hooks/useChangeLanguage.test.tsx, apps/web/src/components/reusable/LanguageMenu.tsx, apps/web/src/components/reusable/LanguageMenu.test.tsx

- [x] 1.1 Create `hooks/useChangeLanguage.ts` exporting `LANGUAGES` (the list now at `LanguageMenu.tsx:11-14`) and `useChangeLanguage()` → `{ currentLocale, changeLanguage }`, with the body of `handleChangeLanguage`/`pick` (`LanguageMenu.tsx:33-62`) moved unchanged (a pick of the current locale does nothing).
- [x] 1.2 `LanguageMenu` uses the hook; its button gets `display: { xs: "none", sm: "inline-flex" }`.
- [x] 1.3 Test `hooks/useChangeLanguage.test.tsx` (regression guard): with `next/navigation` mocked, `changeLanguage("en")` on `/es/polygons-validation?x=1` pushes `/en/polygons-validation?x=1`, sets the `NEXT_LOCALE` cookie and calls `router.refresh`; `changeLanguage("es")` while in Spanish pushes nothing. Minimal mutant: `--find "if (locale === currentLocale) return" --replace "if (false) return"` (adjust to the moved line) must turn the second assertion red.
- [x] 1.4 Keep `LanguageMenu.test.tsx` green; add a case that the button still opens the menu and changing language calls the hook's push.

## 2. Languages in the narrow-screen menu

Globs: apps/web/src/components/reusable/Header/MainNavigation.tsx, apps/web/src/components/reusable/Header/MainNavigation.test.tsx, apps/web/src/test/viewport.ts, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx

Group 2 is disjoint from group 1 except that it imports the hook.

- [x] 2.1 Create `src/test/viewport.ts` with `stubViewportWidth(width)` returning `setWidth(next)`: the `matchMedia` stub now inline at `FarmsUploadStep.test.tsx:394-416`, moved and reused there.
- [x] 2.2 In `MainNavigation`, below `sm` (`useMediaQuery(theme.breakpoints.down("sm"))`), append to the menu a `Divider`, a `ListSubheader` with `t("common:language:select")` and one `MenuItem` per `LANGUAGES` entry (`lang`, `selected` on the current one); a pick calls `changeLanguage` and closes the menu.
- [x] 2.3 Test in `MainNavigation.test.tsx` (fix tripwire, red before 2.2): at 375 px the open menu lists "Inicio", "Análisis", "Metodología", then "Español" (selected) and "English"; picking "English" calls the router push with the English path and closes the menu. Minimal mutant: `--find "theme.breakpoints.down(\"sm\")" --replace "theme.breakpoints.down(0)"` in `MainNavigation.tsx` must turn it red.
- [x] 2.4 Test (regression guard): at 768 px the open menu lists only the three links. Minimal mutant: `--find "down(\"sm\")" --replace "down(\"lg\")"` in `MainNavigation.tsx`.
- [x] 2.5 Test (regression guard): on an admin page with a session at 375 px the menu still lists the sections and "Cerrar sesión" before the languages.

## 3. Manual check

- [ ] 3.1 Not automatable (jsdom has no layout): at 375×812 on a flow page with a country selected, no header element ends beyond 375 px (`[...document.querySelectorAll('header *')].every(e => e.getBoundingClientRect().right <= innerWidth)`). Write the result in the PR.
