## Why

On a phone, once a country is chosen, the header carries the brand, the menu button, the country menu and the language button. At 375 px the language button ends at x = 426, so its globe is cut on every flow page (design review of 10 Dec 2026, item H2; measured again on `dev` on 22 Dec 2026). The header is `position: fixed`, so the page shows no sideways scroll and the overflow goes unnoticed.

## What Changes

- Below 600 px (the theme's `sm` breakpoint) the header hides the language button and the menu button's menu lists both languages under a "Idioma" heading, with the current one marked.
- From 600 px up nothing changes: the language button stays where it is.
- The language-change logic moves out of `LanguageMenu` into a hook that both the button and the menu use, so both keep the cookie, the locale prefix handling and the unsaved-input guard.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `site-navigation`: "Navigation on narrow screens" now moves the language into the menu below 600 px.

## Impact

- `apps/web/src/components/reusable/LanguageMenu.tsx`, `components/reusable/Header/MainNavigation.tsx`, a new `hooks/useChangeLanguage.ts`, their tests and a new test helper `src/test/viewport.ts`.
- No API, contract or environment change.
