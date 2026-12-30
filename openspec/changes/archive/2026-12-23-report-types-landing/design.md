## Context

Change 9 of the variant B batch (order in `report-types-api-read`, design "Context").

**Today:**
- `LandingSteps` gives card 1 the link `{ kind: "template" }` (`apps/web/src/components/page/landing/LandingSteps.tsx:127-137`).
- `StepCard`'s `link` prop is required, and its `"template"` kind renders `CountryFileDownloadButton` (`apps/web/src/components/page/landing/StepCard.tsx:11-27`, `:170-179`).
- `CountryFileDownloadButton` opens the country prompt with `{ type: "download", file }` when the status is `noCountry` (`apps/web/src/components/reusable/CountryFileDownloadButton.tsx:44-50`).
- `CountryPromptResume` has `navigate` and `download` (`apps/web/src/context/DataContext.tsx:48-51`).
- `CountryPromptModal` keeps a pending download and saves it once the chosen country's fields arrive (`apps/web/src/components/page/landing/CountryPromptModal.tsx:23`, `:43-56`, `:63-74`).
- The other users of `CountryFileDownloadButton` are in the upload step (`HowToSteps.tsx:98`, `UploadErrorsPanel.tsx:64`, `FileNotice.tsx:117`, all under `apps/web/src/components/page/uploadData/`). Flow pages require a country (spec `country-selection`), so `noCountry` never happens there.

## Goals / Non-Goals

**Goals:**
- Card 1 without a template link.
- No unreachable code left behind.

**Non-Goals:**
- The `noCountry` status of `useCountryFileDownload`: it stays, it is a true state of the hook and its tests cover it.
- Moving the template anywhere else on the start page.

## Decisions

### D1. `StepCard`'s `link` becomes optional

`link?: StepLink`. The `"template"` kind and the `CountryFileDownloadButton` import go. Without a link, the card renders nothing in its place; the card's own `marginTop: "auto"` on the link keeps cards 2 and 3's links aligned.

- *Rejected:* card 1 linking to the upload page. The whole card already opens it.

### D2. The prompt resumes only page openings

- `CountryPromptResume` becomes `{ type: "navigate"; path: string }`.
- `CountryPromptModal` loses `PendingDownload`, `pendingFile`, the effect and the `useCountryFileDownload` and `CountryFile` imports; `handleContinue` only navigates.
- `CountryFileDownloadButton` is enabled only when `status === "ready"`, and its click only downloads. Its doc comment drops the prompt sentence.

Write the button's disabled rule exactly as `disabled={status !== "ready"}`.

## Data shape, API contract, cross-stack wiring

None.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/components/page/landing/StepCard.tsx` | Without the link, card 1's content height changes; the cards must still line up and the 1366×768 fit hold. | spec `landing-page`, "Fits a 1366×768 screen"; `StepCard.tsx:48-56` |
| `apps/web/src/components/page/landing/LandingSteps.tsx` | None beyond the prop removal. | — |
| `apps/web/src/components/page/landing/CountryPromptModal.tsx` | Removing the effect must not change how a navigate resume closes and selects the country. | `CountryPromptModal.tsx:63-70`; `CountryPromptModal.test.tsx:100-140` |
| `apps/web/src/components/reusable/CountryFileDownloadButton.tsx` | A button enabled without a country would call `download`, which returns without saving: a dead click. It is disabled instead. | `useCountryFileDownload.ts:36-37` |
| `apps/web/src/context/DataContext.tsx` | `setCountryPrompt` callers that pass `download` stop compiling; there is one, removed here. | `CountryFileDownloadButton.tsx:49` |
| `apps/web/src/locales/es/home.json`, `apps/web/src/locales/en/home.json` | Removing a key from one locale only fails `locales.test.ts`. | CLAUDE.md, "Translation parity" |

## Risks / Trade-offs

- [Users who downloaded the template from the start page] → They get it in the upload step, with the report chosen.

## Migration Plan

None.

## Signal tracing

N/A.
