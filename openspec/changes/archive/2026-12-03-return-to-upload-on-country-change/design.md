## Context

`useCountryChange` is the only way to change the analysis country
(`apps/web/src/hooks/useCountryChange.ts:17`). Before an analysis it applies the change at once:
it clears the chosen layers, keeps the farms with the new country and, since EUDR-11, drops the
validation results with `setPolygonsValidationResults(null)` (`useCountryChange.ts:48`). It
navigates only when the caller passes `navigateTo` (`useCountryChange.ts:7`, `:59`), and no
production caller does: the header calls `requestCountryChange(code)`
(`components/reusable/CountryMenu.tsx:70`) and the start page passes it as `onSelect`, which
`CountryPill` calls with the code only (`components/page/landing/LandingStart.tsx:97`,
`components/page/landing/CountryPill.tsx:23`).

The validation results page (`app/[locale]/polygons-validation/page.tsx`) only guards against
missing farms (`NavigateHomepageWhenEmptyData`, which checks `farmsData` alone,
`components/reusable/NavigateHomepageWhenEmptyData.tsx:12`), so with farms and no validation it
renders every count at 0. Stage 1's upload page validates the loaded list when the user presses
its button and then pushes to `/polygons-validation`
(`components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx:69`).

Stage 2's layers page already works without a validation: it validates on "Analizar" as a
direct entry and analyses every farm but the geometry errors
(`components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx:224`, `:290`).

## Goals / Non-Goals

**Goals:**

- From the validation results page, a country change that drops the validation lands on
  stage 1's upload page, in the current language, with the farms kept.
- Any country change that drops an existing validation tells the user why with a notice.

**Non-Goals:**

- Keeping manual validations across the change (already accepted as lost in PR #224).
- Re-validating automatically.
- Any change after an analysis (restart modal), or to the stage 2 pages' behaviour.
- Removing the unused `navigateTo` option.

## Decisions

### 1. The hook decides, from the current pathname

`useCountryChange` reads `usePathname()` (mocked for every test by `src/test/navigation.ts`,
`setPathname`) and, in the before-analysis branch:

```ts
const VALIDATION_RESULTS_PAGE = "/polygons-validation";
const VALIDATION_UPLOAD_PAGE = "/polygons-validation/upload-data";

const hadValidation = polygonsValidationResults !== null;
// ... the existing setters, unchanged ...
setSelectedCountry(code);
if (hadValidation) openSnackbar({ type: "info", message: t("common:countrySelection:validationCleared", { country }) });
const onValidationResults = hadValidation && withoutLocale(pathname) === VALIDATION_RESULTS_PAGE;
const target = navigateTo ?? (onValidationResults ? localizedPath(VALIDATION_UPLOAD_PAGE, i18n.language) : undefined);
if (target) router.push(target);
```

- `withoutLocale` (`utils/flowStages.ts:48`) strips the `/en` prefix; `localizedPath`
  (`utils/languageChange.ts:59`) adds it back for a non-default language, so an English user
  stays in English. `country` is `getCountryName(code, i18n.language as "en" | "es") ?? code`
  (`utils/countries.ts:713`), the same fallback `CountryMenu` uses.
- `openSnackbar` comes from `SnackbarContext` (`context/SnackbarContext.tsx:28`), whose provider
  sits in the root layout above the pages (`app/[locale]/layout.tsx:66`), so the notice survives
  the navigation.
- An explicit `navigateTo` still wins (kept for its existing test).
- The `code === selectedCountry` early return and the after-analysis branch are untouched:
  no notice, no navigation there.

**Alternative rejected — a guard on the results page** that redirects to the upload page
whenever farms exist without validation results. It would be more general, but the results
page can legitimately render with `polygonsValidationResults` null for an instant (stage 1's
upload sets it to null before validating, `PolygonsValidationUploadDataPageContent.tsx:151`,
and pushes to the results page after), and a guard there would race that flow. The regression
also belongs to the country change, which is where the orchestrator asked for the test.

**Alternative rejected — navigating from `CountryMenu`.** The start page would need the same
logic; the hook is already the single entry point.

### 2. Which pages navigate

Only the validation results page (`/polygons-validation`, exact, without the locale) depends on
the validation to show anything. Its sub-page `/polygons-validation/upload-data` is the target.
Stage 2 pages work without a validation (Context), the start page and `/documentation` show
none, and the report and stage 2 results pages need an analysis, which takes the restart path.

### 3. One notice, `info`

Shown whenever existing validation results were dropped, on any page, because on stage 2 the
user loses the "Solo los válidos" choice silently otherwise. Text (key
`common:countrySelection:validationCleared`):

- es: `Cambiaste el país a {{country}}. Valida tus polígonos de nuevo: la validación anterior revisaba otro país.`
- en: `You changed the country to {{country}}. Validate your polygons again: the previous validation checked another country.`

## Data shape / API contract / cross-stack wiring

N/A — the change is local to one web hook and two locale files; no API, model or env var.

## Signal tracing

The notice is a user-facing message, not a signal one stage emits for another: N/A.

## Hazards (Step 2b)

- `apps/web/src/hooks/useCountryChange.ts` — PR #224's review noted that the results page
  stays open with `polygonsValidationResults` null (the reservation this change resolves); a
  new dependency (`pathname`, `openSnackbar`, `t`, `i18n.language`) missing from the
  `useCallback` deps array would read stale values (ESLint `react-hooks/exhaustive-deps` runs in
  `pnpm run lint`).
- `apps/web/src/hooks/useCountryChange.test.tsx` — uses the global router spy and pathname
  from `src/test/navigation.ts`; the setup resets them between tests (`resetNavigation`), so a
  test that sets the pathname must not rely on order. No other known hazard.
- `apps/web/src/locales/es/common.json`, `apps/web/src/locales/en/common.json` — translation
  parity (`src/locales/locales.test.ts`) fails on a key in only one locale.
- `docs/onboarding.md` §2.2 (line 56) states what a country change keeps and drops; not a task
  here (the `documenter` stage updates it).

## Risks / Trade-offs

- [The user on the results page with an open `PolygonDetailModal` is navigated away] → the
  modal belongs to the page and unmounts with it; nothing is lost that the country change
  didn't already drop.
- [A non-localized `navigateTo` from a future caller] → unchanged behaviour; out of scope.

## Open Questions

None blocking; the product choices (stay on stage 2 pages, notice on every page) are put to
the user at Gate 1.
