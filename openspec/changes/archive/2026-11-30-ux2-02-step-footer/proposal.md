## Why

The audit (MB-01) found three ways to move to the next step: a white bar on the upload and layers
pages, a green "Siguiente etapa" bar on the two results pages (iteration 1), and the report's own
bar. The user decided on one shared footer on the six flow screens (decision 2 of iteration 2): the
counters at the left, one filled blue button named with a verb and an object, "Volver" as a link,
the reason when the button is off, and room under the page so the footer never hides its end
(MB-17). The audit also found toasts that never close and sit over the bar (MB-08) and no live
region for them (MB-56). The footer is built first because every later change of the batch
measures against it.

## What Changes

- New `StepFooter` component (`components/page/flow/StepFooter.tsx`): fixed to the bottom of the
  viewport, white, with counters at the left, an optional back link, an optional secondary
  (outlined) button and exactly one contained primary button at the right; a disabled button says
  why in a visible reason that it points at with `aria-describedby`.
- While a `StepFooter` is mounted, the page knows its height (`--monbo-step-footer-height` on the
  document root). `FlowPage` pads its bottom by that height, so the last row is never behind the
  footer, and the notices sit above it.
- Notices: success and information close on their own after 6 seconds; warnings and errors stay
  until closed. Success and information are `role="status"`, warnings and errors `role="alert"`,
  inside a polite live region that exists while the page is at rest. A notice's timer is cleared
  when it closes.
- `STEP_FOOTER_HEIGHT` (72) joins the layout sizes. The pages adopt the footer in `ux2-03`
  (upload and layers), `ux2-04` (both results pages) and `ux2-05` (report), which also delete the
  old bars.

## Non-goals

- Moving any page to the footer: `ux2-03` to `ux2-05`.
- The validation notice's wording and count (MB-24/25): `ux2-13`.
- Notices' look (white card, colored edge): unchanged.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `analysis-flow-stages`: adds "Every flow page ends with one step footer".
- `interface-style`: adds "Notices close on their own and stay clear of the footer".

## Impact

- New `apps/web/src/components/page/flow/StepFooter.tsx` and its test.
- `apps/web/src/components/page/flow/FlowPage.tsx`, `flowLayoutSizes.ts`,
  `apps/web/src/context/SnackbarContext.tsx` and their tests.
- `apps/web/src/locales/{es,en}/flow.json`: the footer's own texts.
- No API, contract or dependency change.
