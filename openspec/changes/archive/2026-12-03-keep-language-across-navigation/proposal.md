## Why

In production, switching the language from English to Spanish on the start page and then pressing
"Empezar en …" opens the next page in English again, and other in-app navigations do the same.
Spanish URLs carry no prefix, so the locale router picks their language from the `NEXT_LOCALE`
cookie. Right after the language menu sets the cookie to `es`, the old English page's `<Link>`
prefetches (`/en`, `/en/documentation`, `/en/polygons-validation/upload-data`) reach the server,
which by default (`serverSetCookie: "always"`) writes the cookie back to `en`. Every navigation
that then goes to an unprefixed path is redirected to `/en/...`. Reproduced against a local
production build; `next dev` does not prefetch links, so it does not show the bug.

## What Changes

- The locale router only sets the `NEXT_LOCALE` cookie when the request has none
  (`serverSetCookie: "if-empty"`). The language menu is the only thing that changes a saved
  language. With this setting the router also lets a saved language win over a URL's prefix: a
  `/en/...` URL requested with a saved `es` redirects to the Spanish page (and vice versa), so a
  late prefetch of the previous language's links can neither rewrite the cookie nor show the old
  language.
- Every in-app navigation (`router.push` / `router.replace`) goes to a path built with
  `localizedPath(path, i18n.language)`, so a page never depends on the cookie to keep its
  language: `useModuleRouter`, `useStageEntry`, `RequireCountry`,
  `NavigateHomepageWhenEmptyData`, `AnalysisOutdatedGuard`, `useCountryChange` (restart),
  `ValidationResultsTable` ("add more") and the stage 1 upload page (to the validation results).
- A test guard fails when a source file navigates to a string-literal internal path without
  `localizedPath`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `site-navigation`: the "One click changes the language" requirement gains that the chosen
  language holds for every later in-app navigation, that only the language menu changes the
  saved language, and that a saved language wins over the language prefix of a URL.
- `web-routes`: the retired stage 2 redirect keeps the requested prefix, but the final page now
  follows the saved language when there is one (before, a `/es/...` URL overwrote a saved `en`).

## Impact

- Web only (`apps/web/src`): `i18nConfig.ts`, the hooks and components listed above, and their
  tests. No API, contract, environment variable or infrastructure change.
- Behaviour change, chosen by the user: someone with a saved language who opens a link in the
  other language (a shared `/en/...` URL with a saved `es`, or `/es/...` with a saved `en`) is
  redirected to the same page in their saved language. A first visit with no cookie still opens
  the link's language and saves it.

## Non-goals

- Changing the URL scheme (no `/es` prefix for Spanish; `prefixDefault` stays `false`).
- Removing `router.refresh()` from the language menu or changing how unsaved input survives a
  language change (`utils/languageChange.ts`).
- Translating any copy, or the admin's own language handling beyond the navigations listed.
