## Why

The 10 Dec 2026 design review left three loose ends in the web's base look:

- **T1, keyboard focus.** Each screen draws its own: 2 px or 3 px outlines, a white translucent one
  in the stepper, `currentColor` in the header, a pale blue shadow (about 1.1:1) in the download
  dialog. Most controls show none: MUI's `ButtonBase` sets `outline: 0`
  (`@mui/material/ButtonBase/ButtonBase.js:54`), so the country and language selectors, every
  plain button, checkbox, tab and menu item rely on a faint ripple.
- **T2, color roles.** Blue and green are both used as accents and nothing says which means what.
  The same colors are also written twice, in `palette.landing` (`apps/web/src/config/theme.ts:89-117`)
  and in `FLOW_COLORS` (`apps/web/src/components/page/flow/flowStyles.ts:5-44`).
- **AD2, MUI theme.** The theme still has the old blue and the old text colors
  (`config/theme.ts:79`, `:85-86`), so a component nobody styled by hand falls back to them. The
  fields' look is applied by hand with `FIELD` in three components, and every other field keeps
  MUI's. A disabled button is MUI's gray, with text at about 1.8:1.

## What Changes

- **One focus ring for the whole site:** a 3 px `#0d64a0` outline with an offset, white on the dark
  surfaces (the start page's header and hero, and the flow header). It only shows for keyboard focus
  (`:focus-visible` / `Mui-focusVisible`). Text fields keep their blue border as their focus.
- **Color roles, written down:** blue for everything the user operates, green for progress,
  completed stages, states and the brand. The chosen country stays green. No screen changes color
  because of this rule.
- **The shared colors are defined once**, in `config/colors.ts`. `palette.landing` and
  `FLOW_COLORS` keep their names and values, and read them from there.
- **The MUI theme carries Monbo's tokens:** `primary`, `text.primary`, `text.secondary`, the field
  look (round corners, white background, borders, red on error even while focused) and the disabled
  button (muted text on the hairline color, 4.68:1).
- `components/reusable/inputs/fieldStyles.ts` (`FIELD`) is removed, and so are the literals
  `#03689E` and `#3A3541` outside the PDF report.

## Non-goals

- The PDF report (`apps/web/src/utils/report/**`), the result colors (`RESULT_COLORS`) and the map
  styles (`config/mapStyles.ts`) don't change.
- Moving every `FLOW_COLORS` or `palette.landing` reader to one name. Both names stay.
- `palette.error`, `palette.success` and the other MUI state colors, `text.disabled`, and disabled
  controls that are not `Button`s.
- Removing `DropZone`'s `appearance="default"` branch, which no screen uses today. Only its literal
  color is replaced.
- The focus ripple of MUI buttons: it stays, under the ring.
- Writing `docs/` or `CLAUDE.md`: design.md lists what the documenter adds.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interface-style`: adds the keyboard focus ring, the color roles, the theme's tokens, the shared
  field look and the disabled button. No existing requirement changes.

## Impact

- `apps/web/src/config/`: new `colors.ts` and `focusRing.ts`; `theme.ts`.
- `apps/web/src/components/page/flow/flowStyles.ts`, and one-line edits in the components that drew
  their own focus or field look (listed in design.md).
- Visible effects: fields across the app take the rounder look, disabled buttons turn bluish gray
  with legible text, unstyled texts go from `#3A3541` to `#0b2545`, and keyboard users see the ring.
- No API, contract, i18n, dependency or environment change.
