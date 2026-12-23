## Context

MUI's `sx` reads a number from 0 to 1 in `width`, `height`, `minWidth` and the like as a fraction of the parent, and a number in `margin` or `padding` as theme spacing (8 px a unit). Five "visually hidden" objects in the web were written as if they were plain CSS:

- `components/page/flow/flowStyles.ts:111-121`, exported as `VISUALLY_HIDDEN`: `top: 0`, `left: 0`, `margin: -1`, `width: 1`, `height: 1`. Its users: the stepper below `sm` (`FlowStepper.tsx:28-30`), the start page's step cards (`landing/StepCard.tsx:130`, `:197`), the compact upload method (`uploadData/MethodButton.tsx:106`) and the manual farm form (`uploadData/manualFarm/ManualFarmModal.tsx:405`).
- Four local copies with `position: "absolute"`, `width: 1`, `height: 1` and no `top`/`left`:
  - `reportGeneration/ReportPreviewPanel.tsx:16-23`, on the preview's status region (`:88`);
  - `uploadData/FarmRowsTable.tsx:52-59`, used at `:259`;
  - `documentation/LayerLimitsSection.tsx:28-35` (`SR_ONLY`), used at `:84`;
  - `admin/AdminLayersPageContent.tsx:49-56`, used at `:254`.

Each box is therefore as wide and tall as its containing block. The report's status region is the one that shows: below `md` its panel is not positioned (`ReportPreviewPanel.tsx:83`), so the containing block is the page, and the box's static position (x = 17 at 375 px) pushes its right edge to 392 px. Measured in Chromium at 375 px on `/report-generation` with a five-farm analysis: `document.documentElement.scrollWidth` is 392, and the status region is the only element whose right edge passes 375.

## Goals / Non-Goals

**Goals:**
- One screen-reader-only style for the whole web, 1 px by 1 px, that never adds scroll.
- The report page at 375 px has no horizontal scroll.
- A guard that keeps new copies out.

**Non-Goals:**
- No change to which texts are hidden or what they say.
- No other phone layout change on the report page.

## Decisions

1. **Fix the shared `VISUALLY_HIDDEN` with pixel strings:** `width: "1px"`, `height: "1px"`, `margin: "-1px"`. Its `top: 0` and `left: 0` stay: they keep the box at its containing block's corner, which is harmless at 1 px and avoids a static position far from the corner.
   - *Alternative rejected:* `visuallyHidden` from `@mui/utils`. It has the right values, but `@mui/utils` is not a direct dependency of `apps/web` (`apps/web/package.json:27-30` lists `@mui/icons-material`, `@mui/material`, `@mui/material-nextjs` and `@mui/x-charts`), and importing a transitive package would break on a future MUI layout change.
2. **The four copies import the shared style.** `FarmRowsTable.tsx:23` and `AdminLayersPageContent.tsx:28` already import from `@/components/page/flow/flowStyles`; `ReportPreviewPanel.tsx:11` too. `LayerLimitsSection.tsx` gains the import, as the landing's `StepCard.tsx:9` does from outside the flow.
   - *Alternative rejected:* fixing each copy in place. Five copies of the same object are what let the error spread; the next copy would repeat it.
3. **A source guard in `flowStyles.test.ts`,** built like `config/focusRing.test.tsx:234-248` on `sourceFiles(SRC)` (`src/test/sourceFiles.ts:14-18`): no file but `components/page/flow/flowStyles.ts` declares `clip: "rect(0 0 0 0)"`.
4. **The measurement is pinned in jsdom through the computed style.** Emotion's rules reach `getComputedStyle` in the tests already (`MethodButton.test.tsx:83` and `MethodologyDocument.test.tsx:533` read the computed `clip`), so a `width` of `100%` against `1px` is observable without a browser.

## Data shape, API contract, cross-stack wiring

N/A: a styling fix inside the web, with no data, route or contract.

## Signal tracing

N/A: the change introduces no signal; it fixes a style.

## Hazards (Step 2b)

- `components/page/flow/flowStyles.ts`: the stepper hides its stage names through this style below `sm`, and `FlowStepper.test.tsx:36-41` asserts the rule set contains `clip:rect(0 0 0 0)` under `max-width:599.95px`. The fix keeps `clip`, so that test stays green. #313 (7de9510c) added the `top`/`left` pin to work around the overflow without finding its cause.
- `components/page/reportGeneration/ReportPreviewPanel.tsx`: the status region must stay mounted and empty before the notice, so the notice is announced (`ReportPageContent.test.tsx:353-363`). Only its `sx` changes.
- `components/page/uploadData/FarmRowsTable.tsx`: the hidden text sits in a table cell; a 1 px absolute box there changes nothing visible. No known hazard beyond that.
- `components/page/documentation/LayerLimitsSection.tsx`: the hidden ", " separates the layer's facts for screen readers, and `MethodologyDocument.test.tsx:533` reads its computed `clip`. Kept.
- `components/page/admin/AdminLayersPageContent.tsx`: no known hazard; the admin is behind its session and the hidden text only labels a cell.
- `components/page/flow/flowStyles.test.ts`, `components/page/reportGeneration/ReportPageContent.test.tsx`: test files; no known hazard.

## Risks / Trade-offs

- [A hidden text pinned at `top: 0; left: 0` of a far containing block] → it is 1 px and clipped, so nothing shows; screen readers read the DOM order, not the position.
- [The source guard reads text, so a copy written differently (for example `clip: "rect(0,0,0,0)"`)] → it would slip through; the guard catches the form every copy used, and the computed-width tests catch the measured effect where it showed.
