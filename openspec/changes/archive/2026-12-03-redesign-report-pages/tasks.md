Web only. Groups 1 and 4 write disjoint files; groups 2 and 3 share `sections.tsx`, `styles.ts`
and the report tests and run in order. Tripwires run with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"` and the
`--find`/`--replace` pairs below (each `--find` occurs once in its file). Fix tripwires must be seen
red against the pre-change tree before the fix.

One task has a manual step: the cover's look against the reference (3.7). Everything else is
asserted by tests.

## 1. Assets and the shared UNDP logo

Globs: apps/web/public/images/report/*, apps/web/public/images/reportCoverBackground*.png, apps/web/src/config/brand.ts, apps/web/src/config/brand.test.ts, apps/web/src/components/reusable/Header/HeaderBrand.tsx, apps/web/src/utils/report/assets.ts

- [x] 1.1 Generate `public/images/report/cover.jpg`, `monbo-logo.png` and `monbo-logo-white.png` with the command in design decision 1 (lower the JPEG quality until `cover.jpg` is ≤ 120 KB). Check each with `sips -g pixelWidth -g pixelHeight` and look at the two logos.
- [x] 1.2 Delete `public/images/reportCoverBackground.png`, `reportCoverBackgroundWhite.png` and `reportCoverBackgroundLeaf.png` after `grep -rn reportCoverBackground apps/web docs` shows only `sections.tsx`.
- [x] 1.3 Add `config/brand.ts` with `undpLogoPath(language)`, use it in `HeaderBrand.tsx:50`, and add `config/brand.test.ts` (`en` → `/images/undp-logo-en.png`, `es` and an unknown language → `/images/pnud-logo-es.png`). Regression guard; mutant: `--file apps/web/src/config/brand.ts --find '=== "en"' --replace '=== "es"'` turns it red. `HeaderBrand.test.tsx` stays green.
- [x] 1.4 In `utils/report/assets.ts`, add the constants for the three new files (paths, for `assetUrl`).

## 2. Header and footer on the content pages

Globs: apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report/styles.ts, apps/web/src/utils/report.test.tsx, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 2.1 Fix tripwire first, in `report.test.tsx` (`pdfTree`): every page but the cover has a `fixed` view with two images, `/images/report/monbo-logo.png` and `/images/pnud-logo-es.png` (`/images/undp-logo-en.png` in English), and each file exists under `public/`. See it red pre-change. Mutant after the fix: `--file apps/web/src/utils/report/sections.tsx --find 'assetUrl(REPORT_LOGO)' --replace 'assetUrl("/images/Logo.png")'` (use that constant name, or adjust the pair to the one used, keeping it a single site).
- [x] 2.2 Fix tripwire first, in `report.test.tsx` (`layoutPages` + `printedLines`): on a farm sheet, a map page, the methodology and a scope page whose considerations wrap onto a second page (reuse the long considerations of `report.test.tsx:1069-1112`), the first printed line of every page starts at `top >= 56`. See it red pre-change. Mutant: `--file apps/web/src/utils/report/styles.ts --find 'paddingTop: 64' --replace 'paddingTop: 30'`.
- [x] 2.3 Fix tripwire first: no page prints "Análisis realizado por" / "Analysis performed by", and the footer view holds no image; every page but the cover still has "Página X de Y" and "ID del análisis: <ID>" (keep `report.test.tsx` "prints on one line, under the page number and below the content"). See it red pre-change. Mutant: `--file apps/web/src/utils/report/sections.tsx --find '<View style={styles.footer} fixed>' --replace '<View style={styles.footer} fixed><Text>Análisis realizado por</Text>'`.
- [x] 2.4 Implement design decisions 3 and 4: `PageHeader` (with `language`) in `FarmSheetPage`, `MapPage`, `MethodologyPage` and each `LayerScopePages` page; `contentPage.paddingTop: 64`; `Footer` without the right text, the logo and `numbered`; remove `phrases.analysisPerformedBy` and `styles.footerLogoImage`.
- [x] 2.5 Check the map page still fits one page: a test with `layoutPages(MapPage(...))` and `satelliteBackground: true` prints every line on page 1. Regression guard; mutant: `--file apps/web/src/utils/report/styles.ts --find 'paddingTop: 64' --replace 'paddingTop: 400'`.

## 3. The cover

Globs: apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report/styles.ts, apps/web/src/utils/report.test.tsx, apps/web/src/utils/reportAcceptance.test.tsx, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 3.1 Fix tripwire first, in `report.test.tsx` "the report's cover": the cover reads "ANÁLISIS N° <RUN.id>" with the ID in lower case, the title, "Imagen referencial · no corresponde a los polígonos analizados", each label upper-cased with its value after it ("ASOCIACIÓN Cooperativa del Sur", "PAÍS DE ORIGEN Costa Rica", "FECHA DEL ANÁLISIS …", "VERSIÓN DE MONBO …"), and the categories with their counts; it has no "Página", no "POLÍGONOS"/"Polígonos", no "CONTENIDO"/"Contenido", no `LINK` node, and no result label or "%". In English: "ANALYSIS NO. <RUN.id>" and "Illustrative image · not the analysed polygons". See it red pre-change. Mutant: `--file apps/web/src/utils/report/sections.tsx --find 'coverPage:analysisNumber' --replace 'coverPage:analysisNumbe'`.
- [x] 3.2 Fix tripwire first, rewrite "draws its images from files that exist under public/": the cover's images are exactly `/images/report/cover.jpg`, `/images/report/monbo-logo-white.png` and `/images/pnud-logo-es.png` (`undp-logo-en.png` in English), each exists under `public/`, and every image the report references (cover and header) ends in `.png` or `.jpg`. See it red pre-change. Mutant: `--file apps/web/src/utils/report/sections.tsx --find 'assetUrl(REPORT_COVER_IMAGE)' --replace 'assetUrl("/images/landing/aerial-forest-river-farm-plots.webp")'` (adjust to the constant name used, single site).
- [x] 3.3 Regression guard: `public/images/report/cover.jpg` is at most 120 KB (`statSync`). Mutant: none applicable to source (it guards a binary); verify by temporarily copying the 3 MB `deforestation-image-example.png` over it, seeing red, and restoring with `git checkout`.
- [x] 3.4 Implement design decisions 5 and 6: the new `CoverPage` and its styles, the keys `coverPage.analysisNumber` ("Análisis N°" / "Analysis No.") and `coverPage.imageCaption` in both locales; remove the cover's `Footer` and the unused cover styles (`coverPageBackground*`).
- [x] 3.5 Update the cover assertions that change with the layout: `report.test.tsx:148-170` ("Polígonos : 3" goes; "País de origen\s*:\s*Costa Rica") and `reportAcceptance.test.tsx:267-271` ("Versión de Monbo : 2.1.0" → the value under its label; "ID del análisis" on every page but the cover, "ANÁLISIS N°" on the cover). Same meaning, new layout.
- [x] 3.6 Remove the cover's index and polygon count (design decision 5): `REPORT_ANCHORS` and the anchor `id` props, the keys `coverPage.indexTitle`, `coverPage.index.*` and `coverPage.polygons`, and `coverIndexLink`. Replace the test "links its index to the sections" with "has no index and no anchors": the cover has no `LINK` node and no `VIEW` in the document has an `id`. Fix tripwire, red pre-change; mutant: `--file apps/web/src/utils/report/sections.tsx --find '<View style={styles.coverCategories}>' --replace '<View style={styles.coverCategories}><Link src="#x">x</Link>'` (adjust to the categories container's actual opening tag, single site).
- [x] 3.7 Manual check (not automatable: visual likeness): render the report in the app's preview in Spanish and English and compare the cover with the reference's first page (image on top with its caption, logos top left, ID top right, navy block, data row at the foot, no results box). Note the result in the commit body.

## 4. The layers table on one page

Globs: apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report/styles.ts, apps/web/src/utils/report.test.tsx

- [x] 4.1 Fix tripwire first, in `report.test.tsx` (`layoutPages(MethodologyPage(...))` + `printedLines`): with enough categories (long descriptions) that today the layers table starts near the bottom of the methodology page and splits, the "Capas utilizadas" heading and every layer's label are printed on the same page. Tune the fixture until it is red pre-change (show the split pages in the failure message).
- [x] 4.2 Implement design decision 7 (`<View wrap={false} style={styles.layersBlock}>` around the heading and the table).
- [x] 4.3 Mutant: `--file apps/web/src/utils/report/sections.tsx --find '<View wrap={false} style={styles.layersBlock}>' --replace '<View style={styles.layersBlock}>'` turns 4.1 red.

## 5. Checks

Files: openspec/changes/redesign-report-pages/tasks.md

- [x] 5.1 From `apps/web`: `pnpm exec vitest run src/utils src/workers src/components/reusable/Header src/config src/locales`, `pnpm exec tsc --noEmit`, `pnpm run lint`.
