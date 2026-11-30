## Context

Today's bars:

- `FlowBottomBar` (`apps/web/src/components/page/flow/FlowBottomBar.tsx:23-66`) is `sticky` at
  `bottom: 0`, `zIndex: 2`, spans the viewport with `marginX: "calc(50% - 50vw)"` and cancels the
  page's bottom padding with `marginBottom: { xs: -1.5, md: -3 }` (`:41`). Its tones are white
  (`default`, 72 px) and green (`nextStage`, 88 px).
- `NextStageBar` (`flow/NextStageBar.tsx:24-103`) is the green tone with "Siguiente etapa", the
  next stage's title and a white "Continuar".
- `FlowPage` (`flow/FlowPage.tsx:11-39`) pads its bottom `{ xs: 1.5, md: 3 }` and clips its x
  overflow so the full-bleed sticky bar adds no horizontal scroll (`:21-24`).
- `flowLayoutSizes.ts:3-15`: `APP_HEADER_HEIGHT` 64, `FLOW_BOTTOM_BAR_HEIGHT` 72,
  `NEXT_STAGE_BAR_HEIGHT` 88, `BAR_GAP` 32, and `RESULTS_SECTION_HEIGHT` built from them.
- Counters are `SummaryStat` (`flow/SummaryStat.tsx:5-27`): icon, bold count, label.
- Notices (`apps/web/src/context/SnackbarContext.tsx`): one always-open MUI `Snackbar` with no
  `anchorOrigin` (MUI's bottom-left) holding a `Stack` of `Alert`s (`:107-130`); each one closes
  itself with a `setTimeout(…, 15000)` for every type, never cleared (`:146-151`). An `Alert` has
  MUI's default `role="alert"`, and there is no live region at rest. The pool reuses closed entries
  (`:62-84`), so an old timer can close a reused notice early. The one test checks the close
  button's name (`SnackbarContext.test.tsx:15-31`).

## Goals / Non-Goals

**Goals:** one footer component with the behaviour of decision 2; the page's end never behind it;
notices that close (success/info), stay above it and are announced.

**Non-Goals:** migrating the pages (`ux2-03` to `ux2-05`); notice texts (`ux2-13`).

## Decisions

### 1. `StepFooter`'s API

```ts
export interface StepFooterAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** forward: an end arrow; download, preview: a start icon. */
  icon?: "forward" | "download" | "preview";
}

interface StepFooterProps {
  /** Names the footer as a landmark (`section` with `aria-label`). */
  label: string;
  /** `SummaryStat`s, at the left. */
  counters?: React.ReactNode;
  /** Why the off button is off; shown at the left after the counters. */
  reason?: string | null;
  /** A text button with a leading arrow, at the left of the actions: "Volver". */
  back?: { label: string; onClick: () => void };
  /** Outlined; only the report uses it. */
  secondary?: StepFooterAction;
  /** The one contained (blue) button. */
  primary: StepFooterAction;
  /** Full-width content, for the `wide` results pages. */
  wide?: boolean;
}
```

- The root is `<Box component="section" aria-label={label}>`, `position: "fixed"`, `left: 0`,
  `right: 0`, `bottom: 0`, `zIndex: theme.zIndex.appBar`, white, `borderTop` the flow hairline and
  the white bar's shadow of today (`FlowBottomBar.tsx:56-58`). Inside, a row with `maxWidth`
  `FLOW_CONTENT_MAX_WIDTH` (`none` with `wide`), `marginX: "auto"`, the page's x padding
  (`{ xs: 2, md: 3 }`), `minHeight: STEP_FOOTER_HEIGHT`, `display: flex`, `flexWrap: wrap`,
  `alignItems: center`, `columnGap: 2.25`, `rowGap: 1`, `paddingY: 1.5`.
- Left: `counters`, then the reason as `<Box component="p" id="step-footer-reason">` at 14 px in
  `FLOW_COLORS.ink2` when `reason` is set.
- Right (`marginLeft: "auto"`, `display: flex`, `gap: 1.5`, `alignItems: center`): `back` as
  `<Button variant="text" startIcon={<ArrowBackRoundedIcon />}>`, then `secondary` as
  `variant="outlined"`, then `primary` as `variant="contained"`. On `xs` the two buttons take
  `flex: 1`.
- A disabled action gets `aria-describedby="step-footer-reason"` when `reason` is set.
- Icons: `forward` → `endIcon={<ArrowForwardRoundedIcon />}`; `download` →
  `startIcon={<DownloadRoundedIcon />}`; `preview` → `startIcon={<VisibilityOutlinedIcon />}`
  (the icons the bars use today, `ReportActions.tsx:5-6`, `NextStageBar.tsx:4`).
- Text sizes are on the scale (`FONT_SIZE` of `ux2-01`).

Rejected:
- Keeping `sticky` (today's bars): a sticky element only sticks within its parent, so it needs the
  full-bleed margin trick and each page must place it last; and the audit's MB-17 (the bar covering
  the last row) is the kind of failure a fixed footer with a measured padding removes by
  construction.
- A footer slot on `FlowPage`: the report and the layers page build the footer from state that
  lives in their own components (`ReportActions`, the layers page content); a slot would force
  lifting it.

### 2. The page reserves the footer's height

- `StepFooter`, in a `useLayoutEffect`, sets
  `document.documentElement.style.setProperty("--monbo-step-footer-height", "<h>px")` with
  `STEP_FOOTER_HEIGHT` first, then (when `ResizeObserver` exists) the measured `offsetHeight` of
  its root on every resize (a phone wraps it to two rows). On unmount it calls
  `removeProperty("--monbo-step-footer-height")`.
- `FlowPage`'s bottom padding becomes
  `{ xs: "calc(var(--monbo-step-footer-height, 0px) + 12px)", md: "calc(var(--monbo-step-footer-height, 0px) + 24px)" }`:
  with no footer it is today's 12/24 px.
- `flowLayoutSizes.ts` adds `export const STEP_FOOTER_HEIGHT = 72;`. `FLOW_BOTTOM_BAR_HEIGHT`,
  `NEXT_STAGE_BAR_HEIGHT` and `RESULTS_SECTION_HEIGHT` stay until `ux2-04`/`ux2-05` remove their
  users.

Rejected: a React context carrying the height (every consumer would re-render on resize, and the
snackbar provider sits in the root layout, above any page); a fixed padding constant (wrong on a
phone, where the footer wraps).

### 3. Notices

- The `Snackbar`'s `sx` gets
  `bottom: { xs: "calc(var(--monbo-step-footer-height, 0px) + 8px)", sm: "calc(var(--monbo-step-footer-height, 0px) + 24px)" }`
  (MUI's own 8/24 px offsets plus the footer).
- The `Stack` gets `aria-live="polite"`; it is rendered at rest (the `Snackbar` is always open).
- `CustomSnackbar`: `role={type === "success" || type === "info" ? "status" : "alert"}` on the
  `Alert`. Auto close only for success and info, after
  `export const NOTICE_AUTO_CLOSE_MS = 6000;`; the effect returns `() => clearTimeout(timer)`.
  Warnings and errors stay until their close button.

Rejected: anchoring notices at the top (they would cover the stepper and the page head the user is
reading); 5 s (the audit allows 5–6 s; 6 s leaves time for a two-count message).

### 4. Footer texts

`flow.json` (es / en) gets `stepFooter.label` "Avance de la etapa" / "Step progress" (the
landmark name used by pages that don't pass their own) and `stepFooter.back` "Volver" / "Back".
Page-specific labels arrive with `ux2-03` to `ux2-05`.

## Risks / Trade-offs

- [A fixed footer covers content while scrolling mid-page] → that is the purpose; the page's end
  is always reachable thanks to the padding.
- [jsdom has no layout: `offsetHeight` is 0] → the effect keeps `STEP_FOOTER_HEIGHT` when the
  measure is 0; the tests assert the initial value and the removal.
- [jsdom may not compute `calc(var(...))` paddings] → if `getComputedStyle` drops the value, the
  test reads the rule Emotion injected (`document.head` style text) for `--monbo-step-footer-height`.
- [Two `StepFooter`s mounted at once (a transition)] → the last unmount removes the variable while
  the other is still mounted. Pages render one footer; the test pins one mount/unmount cycle.

## Migration Plan

N/A: client only, no stored data.

## Open Questions

None.

## API contract

N/A: no API route or model changes.

## Data shape

N/A: a CSS custom property on the document root, not app state.

## Signal tracing

- **Emitter:** `StepFooter`, writing `--monbo-step-footer-height` on `document.documentElement`
  while mounted.
- **Consumer:** `FlowPage` (bottom padding) and the notices' `Snackbar` (bottom offset) read it
  through CSS; both fall back to `0px` without a footer.
- **State change:** N/A: no verdict, counter or gate; only layout.
- **External record:** N/A: nothing a human reads outside the page.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/components/page/flow/StepFooter.tsx` (new) | A `position: fixed` element inside a transformed ancestor is fixed to that ancestor, not the viewport. `FlowPage` has no transform today; keep it so. | `FlowPage.tsx:15-37` |
| `apps/web/src/components/page/flow/StepFooter.test.tsx` (new) | The setup's `afterEach` does not reset the document root's style; the component's unmount must. | `src/test/setup.ts:28-45` |
| `apps/web/src/components/page/flow/FlowPage.tsx` | `overflowX: "clip"` must stay: the old full-bleed bars rely on it until `ux2-05` deletes them. | `FlowPage.tsx:21-24`, `653ead5` |
| `apps/web/src/components/page/flow/FlowPage.test.tsx` | Its two width cases read the content box as the first child's first child; adding padding must not add a wrapper. | `FlowPage.test.tsx:5-7` |
| `apps/web/src/components/page/flow/flowLayoutSizes.ts` | `RESULTS_SECTION_HEIGHT` is shared by both results tables and the map view (map height fixed below md in `44ad8c5`); this change leaves it as is. | `flowLayoutSizes.ts:15`, `44ad8c5` |
| `apps/web/src/context/SnackbarContext.tsx` | Closed entries are reused, and the 15 s timer is never cleared, so an old timer can close a reused notice early. The new effect clears it. | `SnackbarContext.tsx:62-84`, `:146-151` |
| `apps/web/src/context/SnackbarContext.test.tsx` | Its only case finds the success notice with `getByRole("alert")`; success becomes `status`. | `SnackbarContext.test.tsx:15-31` |
| `apps/web/src/locales/{es,en}/flow.json` | The parity test fails on a key in one locale only. | `src/locales/locales.test.ts` (CLAUDE.md, Testing) |
