## Why

The UX audit of 2026-11-29 (iteration 2 of PR #208) measured six text colors under the 4.5:1
contrast minimum (MB-47 to MB-50), and found the app using about twenty font sizes where six would
do (MB-05). Both are shared values: if every screen fixes its own, they drift apart again. This
change sets the shared values first, so the footer, the type-scale sweeps and the screen changes of
this batch build on them.

## What Changes

- Darken the six audited text colors in the shared tokens, keeping their hue:
  - secondary grey `#6b8299` → `#546a80` (`FLOW_COLORS.muted`, theme `landing.muted`);
  - "Listo" green `#2e9e5b` → `#1e7a45` (`FLOW_COLORS.ok`);
  - overlap amber `#a85f00` → `#8a4d00` (`FLOW_COLORS.warn`);
  - the start page's category chips: deforestation `#2f8f5e` → `#1f6e45`, agricultural frontier
    `#a8741a` → `#7a5210`, protected areas `#0f7c86` → `#0b646c` (theme `landing.categories`;
    their tints stay).
- Add the six-size type scale as one module, `config/typeScale.ts` (`TYPE_SCALE`, `FONT_SIZE`).
- Pin every MUI typography variant of the theme to a size of the scale.
- Add a guard test that scans the source for `fontSize` values off the scale. It starts on
  `config/` and the sweeps `ux2-06` to `ux2-11` widen it to the whole app.

## Non-goals

- Sweeping the components' own `fontSize` literals: `ux2-06` to `ux2-11` do it, area by area.
- The browser-built PDF report (`utils/report/**`): it keeps its own A4 scale in points and its
  colors (`RESULT_COLORS`). Moving them would move the pagination of a document that is audit
  evidence, and the auditor did not test the download.
- The layer category colors inside the flow: they come from each country's `categories.json`,
  and the admin already only offers colors with 4.5:1 on their tint
  (`components/page/admin/categoryFormState.ts:15-16`). MB-49 is the start page's three chips only.
- The result palette (`RESULT_COLORS`) and the map colors: `ux2-17` changes the map colors.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `interface-style`: adds that secondary and status texts meet 4.5:1, and that the six type sizes
  and the theme's text variants are defined once. The app-wide "Text uses a six-size type scale"
  requirement belongs to `ux2-06`.

## Impact

- `apps/web/src/config/theme.ts`, `apps/web/src/components/page/flow/flowStyles.ts`: token values.
- New `apps/web/src/config/typeScale.ts`, its guard test and a scanner helper under
  `apps/web/src/test/`.
- Every screen that reads `FLOW_COLORS.muted`, `.ok`, `.warn` or `landing.muted` /
  `landing.categories` gets the darker color with no edit of its own.
- No API, contract, dependency or environment change.
