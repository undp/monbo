## Why

On a phone (375 px) the report page (`/report-generation`) scrolls sideways and shows a white strip at its right. Measured in Chromium at 375 px, the only element past the viewport is the preview panel's screen-reader status (`data-testid="stale-announcer"`): it is 375 px wide, starts at x = 17 and ends at x = 392, so the document is 392 px wide.

Its style is a "visually hidden" object written for CSS but passed to MUI's `sx`, where a number from 0 to 1 is a fraction: `width: 1` and `height: 1` mean 100 %, not 1 px (`apps/web/src/components/page/reportGeneration/ReportPreviewPanel.tsx:16-23`, used at `:88`). Below `md` the panel is not positioned (`ReportPreviewPanel.tsx:83` makes it sticky only from `md`), so the box takes the width of the page and its `overflow: hidden` does not clip it. The same object, with the same error, is copied in three more files (`FarmRowsTable.tsx:52`, `LayerLimitsSection.tsx:28`, `AdminLayersPageContent.tsx:49`) and in the shared `VISUALLY_HIDDEN` (`components/page/flow/flowStyles.ts:111-121`), whose `margin: -1` is also a theme spacing (-8 px), not -1 px. They don't all overflow today only because of where each one sits.

## What Changes

- The shared `VISUALLY_HIDDEN` in `components/page/flow/flowStyles.ts` measures 1 px by 1 px with a -1 px margin, written as pixel strings so MUI reads them as lengths.
- The report's preview panel, the upload step's farm table, the methodology's layer limits and the admin's layers page drop their own copies and use the shared style.
- A guard test fails when a file under `apps/web/src` declares its own screen-reader-only style instead of importing the shared one.
- No visible text, accessible name or announcement changes: the hidden texts read the same.

## Non-goals

- No other phone layout change on the report page (the footer, the preview's height, the "N" badge of `next dev` over the download button).
- No change to what the hidden texts say, or to which elements carry one.
- No new dependency (MUI's own `visuallyHidden` from `@mui/utils` is not a direct dependency of the web).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interface-style`: a new requirement, "Screen-reader-only text takes no room": text that only screen readers read is 1 px and never widens the page, and the report page has no horizontal scroll at 375 px.

## Impact

- Web only: `components/page/flow/flowStyles.ts` and its test, `components/page/reportGeneration/ReportPreviewPanel.tsx`, `components/page/uploadData/FarmRowsTable.tsx`, `components/page/documentation/LayerLimitsSection.tsx`, `components/page/admin/AdminLayersPageContent.tsx`, and `components/page/reportGeneration/ReportPageContent.test.tsx`.
- No API, contract, environment variable or translation change.
