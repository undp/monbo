## Context

The audit (MB-47 to MB-50, "Colores a cambiar por contraste") lists six text colors with their
ratio today and a darker replacement of the same hue. In this repository each of them is defined
once:

- `#6b8299`: `FLOW_COLORS.muted` (`apps/web/src/components/page/flow/flowStyles.ts:25`) and the
  theme's `landing.muted` (`apps/web/src/config/theme.ts:107`). About 50 call sites read one of the
  two (subtitles, table headers, helper texts).
- `#2e9e5b`: `FLOW_COLORS.ok` (`flowStyles.ts:45`), on `okBackground` `#e3f4ea` (`:46`).
- `#a85f00`: `FLOW_COLORS.warn` (`flowStyles.ts:47`), on `warnBackground` `#fff1dc` (`:48`).
- `#2f8f5e`, `#0f7c86`, `#a8741a`: `landing.categories.*.main` (`theme.ts:116-120`), drawn as text
  on their tint by the start page's chips (`components/page/landing/LandingSteps.tsx:125-140`).

No other source file spells these hex values: a grep over `apps/web/src` finds them only in those
two files and in a test factory's category color (`apps/web/src/test/factories.ts:177`, admin data,
not a token). So the fix is a token swap.

The theme sets only `h3` (20/27) and `h4` (16/23) (`theme.ts:164-174`); `h1`, `h2`, `h5` and `h6`
keep MUI's 96, 60, 24 and 20 px. `h1` and `h2` are used by the methodology page with a local size
(`components/page/documentation/MethodologyDocument.tsx:144`,
`components/page/documentation/DocumentationMarkdown.tsx:111`).

The repo already has a WCAG contrast helper for tests, `apps/web/src/test/contrast.ts:12-15`
(`contrastRatio(foreground, background)`), used by `PageEyebrow.test.tsx:20-21`.

## Goals / Non-Goals

**Goals:**

- The six audited colors reach at least 4.5:1 on every background they are drawn on, pinned by a
  test that names each pair.
- One module states the six sizes; the theme's variants use them; a guard test fails on a size off
  the scale in the paths swept so far.

**Non-Goals:**

- Sweeping components' sizes (`ux2-06` to `ux2-11`), the PDF report, the in-flow category colors,
  the result and map palettes (see proposal).

## Decisions

### 1. The token values

| Token | Today | New | Pairs the test pins (ratio, computed) |
|---|---|---|---|
| `FLOW_COLORS.muted` | `#6b8299` | `#546a80` | white 5.60, `pageBackground` `#f6faf8` 5.32, `blue50` `#e8f1fa` 4.90, `blue25` `#f4f9fd` 5.28, `mint` `#eef7f1` 5.12 |
| theme `landing.muted` | `#6b8299` | `#546a80` | white 5.60, `landing.background` `#f6faf8` 5.32 |
| `FLOW_COLORS.ok` | `#2e9e5b` | `#1e7a45` | `okBackground` `#e3f4ea` 4.69, white 5.35 |
| `FLOW_COLORS.warn` | `#a85f00` | `#8a4d00` | `warnBackground` `#fff1dc` 6.00, white 6.68 |
| `landing.categories.deforestation.main` | `#2f8f5e` | `#1f6e45` | its tint `#e5f3ea` 5.43 |
| `landing.categories.agriculturalFrontier.main` | `#a8741a` | `#7a5210` | its tint `#f8eedb` 6.00 |
| `landing.categories.protectedAreas.main` | `#0f7c86` | `#0b646c` | its tint `#e0f2f3` 5.95 |

The values are the audit's. `muted` on `blue50` is the unknown result pill
(`components/page/flow/flowTable.ts:53`). `FLOW_COLORS.leafDark` (`#2f8f5e`, `flowStyles.ts:10`)
and `landing.leaf` (`theme.ts:98`) stay: they paint icons and fills, which need 3:1, not text.

Rejected: computing a darker text color from each token at run time (`darken()`): the values
would be implicit, and the audit already gives tested replacements.

### 2. The type scale module

`apps/web/src/config/typeScale.ts`:

```ts
/** The app's six font sizes, in px (MB-05). Nothing else is used for text. */
export const TYPE_SCALE = [12, 14, 16, 20, 28, 42] as const;
export const FONT_SIZE = { xs: 12, sm: 14, md: 16, lg: 20, xl: 28, xxl: 42 } as const;
```

New code may use `FONT_SIZE.*` or a literal of the scale; the sweeps write literals (their
decision, `ux2-06` design), and the guard accepts both.

### 3. The theme's variants

`createTheme`'s `typography` pins every variant MUI defines to the scale:
`h1: { fontSize: 42 }`, `h2: { fontSize: 28 }`, `h3` stays 20/27, `h4` stays 16/23,
`h5: { fontSize: 20 }`, `h6: { fontSize: 16 }`. `subtitle1` and `body1` (16), `subtitle2`,
`body2` and `button` (14), and `caption` and `overline` (12) are already on the scale through
MUI's rem defaults; the test checks every variant, so a future override off the scale fails.
Line heights are not touched.

### 4. The guard

- `apps/web/src/test/typeScaleScan.ts` exports `offendingFontSizes(source: string)`, returning
  `{ line: number; value: number }[]` for every `fontSize:` value off `TYPE_SCALE`: a bare number
  (`fontSize: 13.5`), a px string (`fontSize: "12px"`) and every number inside a breakpoint object
  (`fontSize: { xs: 26, md: 32 }`). It ignores MUI's named sizes (`fontSize="small"`,
  `fontSize: "inherit"`). `font:` shorthands are added by `ux2-06`.
- `apps/web/src/config/typeScale.test.ts` exports nothing; it holds
  `const SWEPT_PATHS = ["config"]` (paths relative to `src`), reads every `*.ts`/`*.tsx` under
  them that is not a `*.test.*` file with `node:fs`, and fails listing `file:line value` for each
  offender. The sweeps add their paths; `ux2-11` replaces the list with the whole `src` minus
  `utils/report`.

Rejected: an ESLint rule (a custom rule for MUI `sx` objects costs more than this scan, and the
lint config is shared with CI); a stylelint pass (there is no CSS to lint, sizes live in `sx`).

## Risks / Trade-offs

- [Darker greys read heavier in the dense tables] → the audit chose replacements of the same hue;
  the orchestrator checks the screens by eye (tasks group 4).
- [`FLOW_COLORS.ok` also paints the success toast's edge and the selected upload method's badge]
  → both are text or edges on white or `okBackground`, where the new value passes too.
- [The guard is a text scan, not a type check] → it can miss a size computed at run time; the
  sweeps grep for those, and the scanner's own tests pin what it recognizes.

## Migration Plan

N/A: no data, contract or deployment change.

## Open Questions

None.

## API contract

N/A: no API route or model changes.

## Data shape

N/A: no state or stored data changes.

## Signal tracing

N/A: the change introduces no marker, label or state that one stage emits for another.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/config/theme.ts` | The result palette is shared with the PDF report; editing the wrong group would move the report's colors, which `theme.test.tsx:37-51` pins. | `2ec53d4`, `config/theme.test.tsx:38-50` |
| `apps/web/src/config/theme.test.tsx` | Its button cases pin the flow blue `rgb(13, 100, 160)`; new cases must not change them. | `config/theme.test.tsx:22-27` |
| `apps/web/src/components/page/flow/flowStyles.ts` | Many components read these tokens; a renamed key would break them silently in `sx`. Only values change, never keys. | grep of `FLOW_COLORS.muted` call sites |
| `apps/web/src/components/page/flow/flowStyles.test.ts` (new) | No known hazard. | — |
| `apps/web/src/config/typeScale.ts` (new) | No known hazard. | — |
| `apps/web/src/config/typeScale.test.ts` (new) | Reading files with `node:fs` depends on the test's working directory; resolve from `import.meta.url`/`__dirname`, not `process.cwd()`. | vitest runs from `apps/web` (CLAUDE.md, Testing) |
| `apps/web/src/test/typeScaleScan.ts` and its test (new) | No known hazard. | — |
