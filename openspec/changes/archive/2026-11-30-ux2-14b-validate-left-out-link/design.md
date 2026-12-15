## Context

- **The banner.** `SubsetBanner` (`components/page/territorialAnalysis/SubsetBanner.tsx:37-140`)
  computes `leftOut` (`:39-42`): the not-valid IDs, only while the subset is `"valid"`. It shows
  `subset.leftOut` (`:78-87`), the radio group (`:89-127`) and "Ver polígonos" (`:129-137`). It is
  presentational, with callbacks from `TerritorialAnalysisLayersPageContent.tsx:407-420`.
- **The tab in the URL.** The stage 1 results page reads its tab from `?status=` with
  `parseValidationTab` (`utils/validationResults.ts:236-238`). `inconsistent` is a valid value.
- **Links in the flow.** They use `localizedPath(path, language)`
  (`utils/languageChange.ts:59-62`), which prefixes the locale only when it isn't the default.

This change assumes `ux2-13` and `ux2-14` have landed: on that tab, each polygon offers "Validar
manualmente" or "Ver error", and "Quitar".

## Goals / Non-Goals

**Goals:** MB-33, a way from the left-out polygons to their review.

**Non-Goals:** see the proposal.

## Decisions

### 1. A link inside the banner

`SubsetBanner` reads `useRouter()` and `i18n.language`, and appends, inside the left-out `span` after
the sentence, a MUI `Link` (`component="button"`, `type="button"`, `underline="hover"`, the same `sx`
as "Ver polígonos"):

```tsx
onClick={() => router.push(localizedPath("/polygons-validation?status=inconsistent", i18n.language))}
```

Its text is `subset.validateLeftOut`, plural by `count: leftOut.length`. It renders only inside the
existing `leftOut.length > 0` branch, so it follows the same rule as the sentence.

- *Rejected: an `onValidateLeftOut` callback from the page.* The page has no other use for it, and the
  banner already owns the left-out rule.
- *Rejected: a plain `href`.* The flow navigates with the router everywhere else
  (`polygonsValidation/PageFooter.tsx`, `FlowStepper.tsx`), and the test helpers spy on
  `router.push`.

## Data shape / API contract / cross-stack wiring

N/A. Navigation and i18n only.

## Signal tracing

N/A. No signal between stages. The URL's `status` is an existing input of the stage 1 page.

## Failure modes

- **A stale left-out list after a manual validation in stage 1.** The banner is computed from the
  flow state on every render, so coming back shows the new list.

## Risks / Trade-offs

- [Leaving the layers page loses an unsaved choice] → No loss. The page's choices are stored as a
  draft (`analysisDraft`), as the "Ver polígonos" link already relies on.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/components/page/territorialAnalysis/SubsetBanner.tsx` | Its radio group handles the arrows itself; a new focusable must stay outside it. It has no test today. | d0a975b; `SubsetBanner.tsx:89-127`. |
| `apps/web/src/components/page/territorialAnalysis/SubsetBanner.test.tsx` (new) | — | No known hazard. |
| `apps/web/src/locales/{es,en}/territorialAnalysis.json` | Parity and used-keys tests; plural keys need `_one` and `_other`. | `src/locales/locales.test.ts`; d0a975b, 9ef723a. |
