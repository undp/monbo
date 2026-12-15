Groups 1 and 2 are mutually disjoint in files; group 3 only runs checks. Tests are written first in
each group. Mutant commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`; each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use the
equivalent single-site edit and record it in your report. Line numbers are at HEAD 55532e5.

## 1. Contrast tokens (MB-47 to MB-50)

Files: apps/web/src/components/page/flow/flowStyles.ts, apps/web/src/components/page/flow/flowStyles.test.ts, apps/web/src/config/theme.ts, apps/web/src/config/theme.test.tsx

- [x] 1.1 Fix tripwire, written first and observed red: new `flowStyles.test.ts`. Using
      `contrastRatio` from `@/test/contrast`, assert ≥ 4.5 for every `FLOW_COLORS` pair of design.md
      Decision 1 (`muted` on `white`, `pageBackground`, `blue50`, `blue25`, `mint`; `ok` on
      `okBackground` and `white`; `warn` on `warnBackground` and `white`), one `it` per token, the
      pair named in the failure message. Red pre-change (`muted` on white is 3.98). Mutant:
      `--file apps/web/src/components/page/flow/flowStyles.ts --find 'muted: "#546a80",' --replace 'muted: "#6b8299",' --test apps/web/src/components/page/flow/flowStyles.test.ts`.
- [x] 1.2 Fix tripwire (same file, red pre-change: 2.99): the `ok` case. Mutant:
      `--file apps/web/src/components/page/flow/flowStyles.ts --find 'ok: "#1e7a45",' --replace 'ok: "#2e9e5b",' --test apps/web/src/components/page/flow/flowStyles.test.ts`.
      The `warn` case is a fix tripwire too (4.39 pre-change). Mutant:
      `--file apps/web/src/components/page/flow/flowStyles.ts --find 'warn: "#8a4d00",' --replace 'warn: "#a85f00",' --test apps/web/src/components/page/flow/flowStyles.test.ts`.
- [x] 1.3 Fix tripwire, written first and observed red: in `theme.test.tsx`, a `describe("theme
      landing text colors")` asserting ≥ 4.5 for `theme.palette.landing.muted` on white and on
      `landing.background`, and for each `landing.categories.*.main` on its own `tint`. Red
      pre-change. Mutant:
      `--file apps/web/src/config/theme.ts --find 'deforestation: { main: "#1f6e45"' --replace 'deforestation: { main: "#2f8f5e"' --test apps/web/src/config/theme.test.tsx`.
- [x] 1.4 Change the values of design.md Decision 1 in `flowStyles.ts` (`muted`, `ok`, `warn`) and
      `theme.ts` (`landing.muted`, the three `landing.categories.*.main`), keys unchanged. Update
      the comments that state ratios. The existing `theme.test.tsx` cases (buttons, result
      palette) stay unchanged and green.

## 2. The type scale, the theme's variants and the guard (MB-05 foundation)

Files: apps/web/src/config/typeScale.ts, apps/web/src/config/typeScale.test.ts, apps/web/src/test/typeScaleScan.ts, apps/web/src/test/typeScaleScan.test.ts, apps/web/src/config/theme.ts, apps/web/src/config/theme.test.tsx

- [x] 2.1 Fix tripwire, written first and observed red (the module doesn't exist):
      `test/typeScaleScan.test.ts` for `offendingFontSizes` (design.md Decision 4): `fontSize: 13.5`
      → `[{ line: 1, value: 13.5 }]`; `fontSize: "12px"` → none; `fontSize: "11px"` → 11;
      `fontSize: { xs: 26, md: 32 }` → 26 and 32; `fontSize: 14` → none; `fontSize: "inherit"` and
      `fontSize="small"` → none; a three-line source reports the right line numbers. Mutant
      (post-change):
      `--file apps/web/src/test/typeScaleScan.ts --find 'TYPE_SCALE.includes(' --replace '!TYPE_SCALE.includes(' --test apps/web/src/test/typeScaleScan.test.ts`
      (adapt the literal to the single site where the scanner tests membership).
- [x] 2.2 Create `config/typeScale.ts` (Decision 2) and `test/typeScaleScan.ts` (Decision 4).
- [x] 2.3 Fix tripwire, written first and observed red: in `theme.test.tsx`, a case that every
      variant of `theme.typography` (`h1`…`h6`, `subtitle1`, `subtitle2`, `body1`, `body2`,
      `button`, `caption`, `overline`) resolves to a px size in `TYPE_SCALE` (convert MUI's rem
      strings with `theme.typography.pxToRem`'s base 16, or parse `"Nrem"` × 16). Red pre-change
      (`h1` is 96). Mutant:
      `--file apps/web/src/config/theme.ts --find 'h1: { fontSize: 42 },' --replace 'h1: { fontSize: 44 },' --test apps/web/src/config/theme.test.tsx`.
- [x] 2.4 Pin the theme's variants as in Decision 3 (`h1: { fontSize: 42 },`, `h2: { fontSize: 28 },`,
      `h5: { fontSize: 20 },`, `h6: { fontSize: 16 },`; `h3` and `h4` unchanged).
- [x] 2.5 Regression guard: `config/typeScale.test.ts` with `const SWEPT_PATHS = ["config"]`,
      scanning as in Decision 4 (resolve `src` from the test file's own location). Green after 2.4.
      Mutant (an off-scale size in a swept file turns it red):
      `--file apps/web/src/config/theme.ts --find 'fontSize: 20,' --replace 'fontSize: 21,' --test apps/web/src/config/typeScale.test.ts`.

## 3. Check

Files: (none)

- [ ] 3.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.
- [x] 3.2 `openspec validate ux2-01-design-tokens --strict` passes.

## 4. Manual check (handed to the orchestrator)

Files: (none expected)

- [x] 4.1 jsdom paints no colors on a real screen. After this change's commit, the orchestrator
      opens `pnpm dev` and looks at the start page's three category chips, the validation results
      (headers, "Listo" badge, "Se superpone con …") and the layers page's helper texts, and records
      in the PR that the darker colors read as intended. The coder ticks this once the hand-off is in
      its report.
