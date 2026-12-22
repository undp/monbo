## Context

The header is assembled in `apps/web/src/components/reusable/Header/index.tsx:41-57`: brand, `MainNavigation`, and a right-aligned box with `CountryMenu` (inside `HeaderNavigation`) and `LanguageMenu`. `MainNavigation` already folds the links into a menu below 900 px (`MainNavigation.tsx:136` hides the inline `nav` under `md`; `MainNavigation.tsx:166-211` is the menu button and its `Menu`). The language change lives inside `LanguageMenu` (`LanguageMenu.tsx:33-57`): it sets the `NEXT_LOCALE` cookie, calls `startLanguageChange()` so pages keep unsaved input, strips any locale prefix and pushes the same path and query in the new locale, then `router.refresh()`. The button is `LanguageMenu.tsx:66-75`. The existing translations `common:language:select` ("Idioma" / "Language"), `nameEs` and `nameEn` cover every label this change needs.

Measured on `dev` at 375×812 with Costa Rica selected: the right box's `DIV` and the `Idioma` button end at x = 426.

## Goals / Non-Goals

**Goals:**
- No header element ends beyond the viewport's width at 375 px, on any page.
- The language stays one tap away on a phone, inside the menu that already holds the links.

**Non-Goals:**
- No change from 600 px up: tablet and desktop keep the language button.
- The country menu stays in the header (the country decides the analysis, so it stays visible).
- The admin pages' menu content (sections, "Log out") is unchanged apart from the added languages.

## Decisions

1. **Breakpoint `sm` (600 px).** The theme's `sm` is already the "phone" line of the flow (`FarmsUploadStep.tsx:185`, `useMediaQuery(theme.breakpoints.down("sm"))`). At 768 px the header fits with both menus (screenshot on `dev`, 22 Dec 2026). Alternative rejected: moving it below 900 px with the links; it hides the language on tablets with no need.
2. **A hook, `hooks/useChangeLanguage.ts`, returns `{ currentLocale, changeLanguage(locale) }`** with the body of `handleChangeLanguage` and `pick` (`LanguageMenu.tsx:33-62`) moved unchanged: a pick of the current locale only closes. `LanguageMenu` and `MainNavigation` both call it. Alternative rejected: rendering `LanguageMenu` inside the menu; nested MUI menus trap focus badly, and two copies of the logic would drift (the prefix stripping was a past bug, #233).
3. **Hide the button with CSS, not by unmounting.** `LanguageMenu`'s `Button` gets `display: { xs: "none", sm: "inline-flex" }`. The header is server-rendered around client islands, so a CSS breakpoint avoids a flash at first paint. The menu entries in `MainNavigation` are shown with `useMediaQuery(theme.breakpoints.down("sm"))`: the menu only exists after a tap, so a hook is safe there.
4. **Menu layout:** after the existing links (and after "Log out" on admin pages), a `Divider`, a `ListSubheader` with `t("common:language:select")`, then one `MenuItem` per language with `lang={locale}`, `selected` on the current one and its name (`common:language:nameEs` / `nameEn`). Picking calls `changeLanguage` and closes the menu.

API contract: N/A, web only. Data shape: N/A. Cross-stack wiring: N/A.

## Risks / Trade-offs

- [The menu now mixes navigation and a setting] → The subheader separates them, the same pattern the admin menu uses for the country (`MainNavigation.tsx:180-184`).
- [Two components render language items] → Both come from one hook and one list of languages, exported from the hook.

## Hazards (Step 2b)

- `components/reusable/LanguageMenu.tsx`: losing the locale-prefix stripping or the query string sends the user to the wrong page; evidence #233 ("keep the chosen language across in-app navigation"), `LanguageMenu.tsx:45-51`.
- `components/reusable/Header/MainNavigation.tsx`: the "Análisis" link explains the country first on the start page (`MainNavigation.tsx:118-129`, #290, #307), and admin pages list their sections and "Log out" (`MainNavigation.tsx:180-209`); both must survive the new items.
- `hooks/useChangeLanguage.ts`: new file, no known hazard.
- `src/test/viewport.ts`: new file; the same stub already exists inline in `components/page/uploadData/FarmsUploadStep.test.tsx:394-416`, no known hazard.

## Signal tracing

N/A: the change introduces no signal between stages.
