Paths are relative to `apps/web/`. Run one test file with `pnpm exec vitest run <path>` from there (first `pnpm install --frozen-lockfile`).
Groups 1 to 4 share the test files, so they run in order.

Mutants run from the repository root with
`node "$HOME/.inventures-pipeline/current/runtime/falsify.mjs" --file <path> --find <literal> --replace <literal> --test <test path>`.
"Fix tripwire" tests must be seen failing on the tree before the change they cover.

## 1. The percentage and its example

Files: apps/web/src/content/documentation/es/calculation.md, apps/web/src/content/documentation/en/calculation.md, apps/web/src/content/documentation/es/area.md, apps/web/src/content/documentation/en/area.md, apps/web/public/images/documentation/farm_percentage_example.svg, apps/web/src/utils/documentation.test.ts

- [x] 1.1 Write the tests in `src/utils/documentation.test.ts`, and see them fail: for each language, the section's visible text and code blocks outside "More detail" have the new formula, "900 + 900 + 300" and the diagram's path, and don't have "Gauss", `loss_pixel_partial.svg`, `gauss_area_formula.svg` or "(2 × 900"; the block "cómo se mide la superficie de cada trozo" / "how the area of each piece is measured" has Gauss's formula, "= 300 m²" and both old diagrams. Fix tripwire. Mutant in `es/calculation.md`: `--find "900 + 900 + 300"` `--replace "2 × 900 + 300"`.
- [x] 1.2 Write the test of the diagram's scale: it reads `farm_percentage_example.svg` and measures `farm` (10,000), `pixel-1` and `pixel-2` (900) and `piece` (300), and finds no coordinate text such as "(0, 0)". Fix tripwire (the file doesn't exist). Mutant in the SVG: `--find "60,25 30,15\" fill=\"#D32F2F\""` `--replace "60,20 30,15\" fill=\"#D32F2F\""`.
- [x] 1.3 Write the test of the unit: the summary and the formula of `calculation`, and the summary and headings of `area`, have no "polígono" / "polygon". Fix tripwire. Mutant in `es/area.md`: `--find "superficie de una parcela?"` `--replace "superficie de un polígono?"`.
- [x] 1.4 Draw the SVG of design decision 2 and apply the copy of `calculation.md` and `area.md` from "Exact copy".

## 2. The comparison table

Files: apps/web/package.json, apps/web/pnpm-lock.yaml, apps/web/src/components/page/documentation/DocumentationMarkdown.tsx, apps/web/src/content/documentation/es/categories.md, apps/web/src/content/documentation/en/categories.md, apps/web/src/components/page/documentation/MethodologyDocument.test.tsx

- [x] 2.1 Write the test in `MethodologyDocument.test.tsx` with the real content, in both languages: the categories section has a `table` with the three column headers and, in the row of the finding, "dentro" under "what to avoid" and "fuera" under "what is allowed"; the 80% example is outside the "More detail" blocks. Fix tripwire. Mutant in `DocumentationMarkdown.tsx`: `--find "[remarkGfm, remarkDirective"` `--replace "[remarkDirective"`.
- [x] 2.2 Add `remark-gfm` `^4.0.1` with pnpm, the plugin and the table's components (design decision 3).
- [x] 2.3 Apply the copy of `categories.md`.
- [x] 2.4 Test that a layer's considerations with a `|` table and `~text~` still show them as text. Regression guard. Mutant in `DocumentationMarkdown.tsx`: `--find "<ReactMarkdown components={considerationComponents}>"` `--replace "<ReactMarkdown remarkPlugins={REMARK_PLUGINS} components={considerationComponents}>"`.

## 3. The rule at a 0% threshold

Files: apps/web/src/locales/es/methodology.json, apps/web/src/locales/en/methodology.json, apps/web/src/components/page/documentation/CategoryBlock.tsx, apps/web/src/components/page/documentation/MethodologyDocument.test.tsx

- [x] 3.1 Write the test: categories of both polarities with threshold 0 show "dentro de la capa: 0%" and "fuera de la capa: 0%" without "o menos", and "más de 0%"; the same in English. Fix tripwire. Mutant in `CategoryBlock.tsx`: `--find "thresholdPercentage === 0"` `--replace "thresholdPercentage < 0"`. The existing tests with 10% and 0,5% (`MethodologyDocument.test.tsx:344,358`) stay unchanged as regression guards.
- [x] 3.2 Add `okAtZero` to both polarities in both languages, and choose it in `CategoryBlock.tsx` (design decision 4).

## 4. The EUDR date

Files: apps/web/src/content/documentation/es/limits.md, apps/web/src/content/documentation/en/limits.md, apps/web/src/utils/documentation.test.ts

- [x] 4.1 Write the test of design decision 5, in both languages: the date of the link's address is in the block's first paragraph. Fix tripwire. Mutant in `es/limits.md`: `--find "1115/2026-09-18"` `--replace "1115/2026-12-26"`.
- [x] 4.2 Apply the copy of `limits.md`.

## 5. Developer notes and checks

Files: apps/web/README.md

- [x] 5.1 In `README.md`, "Documentation page": say that the sections accept Markdown tables (`remark-gfm`) and that the EUDR date and its link change together.
- [x] 5.2 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` exit 0.
- [x] 5.3 On the production build with a mocked API, in headless Chromium at 1366 and 390 px, in both languages: the diagram, the table and the blocks look right and the page has no horizontal scroll.
