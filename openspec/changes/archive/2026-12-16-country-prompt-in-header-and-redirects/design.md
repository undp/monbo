## Context

Paths are relative to `apps/web/src/`. This change needs `countryPromptOpen` / `setCountryPromptOpen` in `DataContext` and the modal in `LandingStart`, both from `explicit-country-on-start-page`.

- `components/reusable/Header/index.tsx:51-53` wraps only `CountryMenu` in `HeaderNavigation`, which hides its children on the admin pages (`components/reusable/Header/HeaderNavigation.tsx:13-14`).
- `components/reusable/Header/MainNavigation.tsx:101-106` builds the "analysis" link. The bar renders it at `:123-148`, the narrow menu at `:169-180`, where a click already closes the menu (`:176`). The component already knows if it is on the start page (`:65`).
- `components/reusable/RequireCountry.tsx:20-24` redirects when the country is hydrated and missing.

## Goals / Non-Goals

**Goals:** one place to choose the country on the start page; no silent redirect for lack of a country.

**Non-Goals:** returning to the requested page; changing the admin's header.

## Decisions

### 1. `HeaderNavigation` hides the selector

It returns `null` on the admin pages and on the start page (`useIsStartPage`, `hooks/useIsStartPage.ts:8`). Both hooks run before the condition. `CountryMenu` keeps no knowledge of routes; only its comment ("shows on every page", `components/reusable/CountryMenu.tsx:14-16`) changes.

Rejected: checking the route in `CountryMenu`. The rule for where the selector shows already lives in `HeaderNavigation`.

### 2. "Análisis" is intercepted on the start page only

With `startPage && countryHydrated && !selectedCountry`, a plain click on the "analysis" link calls `event.preventDefault()` and `setCountryPromptOpen(true)`. A click with Ctrl, Cmd, Shift or Alt is left alone, so opening a new tab works; that tab is then explained by decision 3. The link keeps its `href`. In the narrow menu the same click also closes the menu. `next/link` runs `onClick` first and does not navigate when the event is prevented.

From other pages the link navigates and decision 3 explains.

Rejected: no interception, relying on the redirect alone. It works, but the start page would unmount, go blank and play its entrance again before the modal. Rejected: a `<button>` in place of the link, which loses "open in a new tab".

### 3. `RequireCountry` asks for the explanation when it redirects

`setCountryPromptOpen(true)` next to `router.replace(...)`, in the same effect and condition. The provider survives the navigation because both routes share the `[locale]` layout, so the start page mounts with the prompt open. It also covers a stored country that lost its layers while the user was on a module page (`context/DataContext.tsx:754-768`).

Rejected: a query parameter (`/?country=required`). It would stay in the URL, and a reload or a shared link would show the modal again.

### Data shape, API contract, infrastructure

N/A: no new data and no request.

## Signal tracing

Signal: `countryPromptOpen`, defined in the previous change.

- **Emitter:** added here: `MainNavigation` ("Análisis" on the start page) and `RequireCountry` (redirect).
- **Consumer:** `LandingStart`, unchanged.
- **State change:** none beyond opening the modal.
- **External record:** N/A, as in the previous change.

## Hazards per file

| File | Failure mode | Evidence |
|---|---|---|
| `components/reusable/Header/HeaderNavigation.tsx` | A hook after an early return breaks the rules of hooks. | `HeaderNavigation.tsx:13-14` |
| `components/reusable/Header/MainNavigation.tsx` | Acting before hydration would explain to a user whose stored country hasn't been read yet. | `context/DataContext.tsx:428-432` |
| `components/reusable/RequireCountry.tsx` | Prompting before hydration would open the modal on every reload of a module page. | `RequireCountry.tsx:21` |
| `components/reusable/CountryMenu.tsx` | Only the comment changes. No known hazard. | — |
| In-app links | Links must keep the page's language; only the click is intercepted, never the `href`. | #233 |

## Risks / Trade-offs

- [The user leaves the start page with the browser's Back while the modal is open, and it is open again on return] → It is still true: there is no country. It never shows with a country, because the modal also checks `!selectedCountry`.
- [After choosing, the user doesn't land on the page of the direct link] → Accepted: "Empezar en {país}" is one click away.

## Migration Plan

Deploys with the web image, in the same PR as the previous change. Rollback is a revert.

## Open Questions

None.
