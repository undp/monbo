## Context

The report is built in the browser with `@react-pdf/renderer` ^4.9.0 (`apps/web/package.json:31`),
in a worker (`apps/web/src/workers/reportPdf.worker.tsx`). Its pages live in
`apps/web/src/utils/report/sections.tsx` and its styles in `utils/report/styles.ts`. Today:

- `CoverPage` (`sections.tsx:199-333`) draws three PNGs (`reportCoverBackground.png`,
  `reportCoverBackgroundWhite.png`, `reportCoverBackgroundLeaf.png`), a 48 pt title in two lines,
  rows "label: value" (association, country, analysis ID, analysis date, Monbo version, polygons),
  the categories as chips, an index, and a `Footer` with `numbered={false}`.
- `Footer` (`sections.tsx:125-156`) prints "Página X de Y" and "ID del análisis: …" at the left, and
  "Análisis realizado por" + `/images/Logo.png` (the old "Monbo by UNDP" logo, 139×30 px) at the right.
- No page has a header; `contentPage` has `padding: 30, paddingBottom: 60` (`styles.ts:79-85`).
- `MethodologyPage` (`sections.tsx:905-1048`) prints the categories table and then the layers table
  (`m("layersTitle")`, "Capas utilizadas" / "Layers used"); each `TableRow` is `wrap={false}`
  (`sections.tsx:880-903`), but the table itself can break between rows.
- The app's header shows `/images/Logo.svg` (or `Logo-white.svg` on the start page), a 1 px
  separator and `/images/pnud-logo-es.png` / `/images/undp-logo-en.png`
  (`apps/web/src/components/reusable/Header/HeaderBrand.tsx:36-52`).
- The start page's hero uses `/images/landing/aerial-forest-river-farm-plots.webp` (1280×640),
  an AI-generated, decorative aerial view (`components/page/landing/LandingHero.tsx:17-18`).
- react-pdf's `Image` decodes only PNG and JPEG: no WebP and no SVG.

The user's reference (`reporte 01.pdf`, first page) has the image across the top ~40 % with a
"Imagen referencial · no corresponde al polígono analizado" caption, the logos at the top left over
the image, "REPORTE N° …" at the top right, and a navy block with the title and a row of labelled
data at the foot. The user asked for the same look without its results box.

## Goals / Non-Goals

**Goals:**
- The cover described in the `category-report` delta; the header logos on every other page; the
  footer with only the page number and the analysis ID; the layers table kept on one page.

**Non-Goals:**
- Date and number formats (next change, `unify-report-formats`), the excluded farms section
  (previous change), the plot verdict (pending the user's decision, untouched here).
- The improvements the user discarded: an opening summary, maps on one page, less repetition, seals,
  a "Mapas utilizados" table, a new index. The categories stay on the cover.
- The usage report PDF (`utils/report/usage/usageReportPdf.tsx`), which keeps `/images/Logo.png`.
- The categories table: only the layers table was asked for (its rows are already unbreakable).
- Regenerating the sample PDFs: done once, at the end of `unify-report-formats`.

## Decisions

1. **PDF-ready assets under `apps/web/public/images/report/`**, generated once with `sharp` (already
   installed as a dependency of `next`; not added to `package.json`) and committed:
   - `cover.jpg`: the landing WebP as JPEG, 1280 px wide, quality chosen so the file is at most
     120 KB (every PDF of a ZIP embeds it once);
   - `monbo-logo.png` and `monbo-logo-white.png`: `Logo.svg` and `Logo-white.svg` rasterised at 8×
     (848×240 px), sharp enough in print at the sizes below.
   The UNDP logos reuse `/images/pnud-logo-es.png` and `/images/undp-logo-en.png` (PNG already).
   Command, from `apps/web` (recorded here so the assets can be regenerated):
   ```bash
   node -e '
   const sharp = require(require("path").resolve(require("fs").readdirSync("node_modules/.pnpm").filter(d => d.startsWith("sharp@")).map(d => "node_modules/.pnpm/" + d + "/node_modules/sharp")[0]));
   (async () => {
     await sharp("public/images/landing/aerial-forest-river-farm-plots.webp").jpeg({ quality: 52, mozjpeg: true }).toFile("public/images/report/cover.jpg");
     for (const [src, out] of [["Logo.svg", "monbo-logo.png"], ["Logo-white.svg", "monbo-logo-white.png"]])
       await sharp("public/images/" + src, { density: 72 * 8 }).png().toFile("public/images/report/" + out);
   })();'
   ```
   Alternatives rejected: drawing the logo with react-pdf's `<Svg>` primitives (copies ~5 KB of path
   data into TSX and depends on react-pdf's gradient support); keeping `Logo.png` (it is the old
   logo, with "By UNDP"); a committed generator script with `sharp` as a dev dependency (a new pinned
   dependency for a one-off asset).
2. **One source for UNDP's logo by language.** Add `apps/web/src/config/brand.ts` with
   `undpLogoPath(language)` (`"/images/undp-logo-en.png"` for `en`, `"/images/pnud-logo-es.png"`
   otherwise) and use it in `HeaderBrand.tsx:50` and in the report, so the app and the PDF can't
   drift. Monbo's report logos are constants in `utils/report/assets.ts`.
3. **Header: a `PageHeader` component, `fixed`, in every content page** (`FarmSheetPage`, `MapPage`,
   `MethodologyPage`, `LayerScopePages`), absolutely positioned at `top: 24, left: 30`: Monbo's logo
   14 pt high (49.5 pt wide), a 1 pt separator 12 pt high at 20 % black, UNDP's logo 18 pt high
   (8.85 pt wide), gaps of 8 pt — the proportions of `HeaderBrand` (32 px / 28 px / 40 px). The logos
   keep the default image cache (same file on every page); the map images keep `cache={false}`
   (`sections.tsx:820-828`). `contentPage.paddingTop` becomes 64 so content starts below the header,
   also on wrapped pages. Alternative rejected: a header inside the page flow (not repeated on a
   wrapped page).
4. **Footer** keeps its left column (page number over the ID, `sections.tsx:135-146`) and drops the
   right `Text` with "Análisis realizado por" and the logo; the key `phrases.analysisPerformedBy`
   goes from both locales (its only reader is `sections.tsx:149`). `Footer`'s `numbered` prop goes:
   only content pages use it now.
5. **Cover layout** (A4, 595.28×841.89 pt), page background navy `#0a2440` (the start page's
   `landing.navy`, `apps/web/src/config/theme.ts:94`):
   - image box: absolute, top 0, full width, 46 % of the height, `objectFit: "cover"`; a navy band
     at 35 % opacity over its top 110 pt so the white logos read on any part of the photo; the
     caption at its bottom right, 8 pt, white at 85 %;
   - top bar at `top: 28`, `left/right: 36`: `monbo-logo-white.png` 18 pt high, a white separator at
     40 %, UNDP's logo 26 pt high; at the right, `ANÁLISIS N°` (from the new key
     `coverPage.analysisNumber`, upper-cased) and the ID as it is, 8 pt, letter spacing 1.2, white;
   - navy block from 46 % to the bottom, padding 36: the title (both existing lines) 32 pt, weight
     700, white; the categories as today's chips restyled for a dark background (white text, a
     translucent white border, the category's dot);
   - **no index**: the user asked to remove "Contenido" from the cover. With it go `REPORT_ANCHORS`
     and the `id` props that were only its link targets (`sections.tsx:66-72,611,921,1080`), and the
     keys `coverPage.indexTitle` and `coverPage.index.*`;
   - data row, absolute at the block's bottom (`bottom: 36`): one column per item, `flex: 1`, label
     7.5 pt upper-cased, letter spacing 1, `#8FB8DE`, value 11 pt white, wrapping inside its column.
     Items: association and country (each only when not empty, as today `sections.tsx:264-275`),
     analysis date, Monbo version. The ID is not repeated in the row, and the number of polygons
     goes (the user asked to remove it; the key `coverPage.polygons` goes with it).
   - No `Footer` on the cover.
   Alternative rejected: dropping the categories to match the reference exactly — the user
   asked to remove only the index and the polygon count.
6. **Image caption**: "Imagen referencial · no corresponde a los polígonos analizados" /
   "Illustrative image · not the analysed polygons" (new key `coverPage.imageCaption`). The photo
   shows farm plots and the report is audit evidence: a reader must not take it for the analysed
   farms. The reference report has the same caption.
7. **Layers table on one page**: wrap the layers heading and its table in
   `<View wrap={false} style={styles.layersBlock}>` (`layersBlock` an empty style object, so the
   block is findable). A country has at most a dozen layers (rows of ~25 pt), so the block always
   fits a page. Alternative rejected: `minPresenceAhead` on the heading (keeps only the heading with
   the first row, the table still splits).
8. **Old cover assets** `public/images/reportCoverBackground.png`, `reportCoverBackgroundWhite.png`
   and `reportCoverBackgroundLeaf.png` are deleted after checking nothing else uses them
   (`grep -rn reportCoverBackground apps/web/src docs` lists only `sections.tsx:236-250`).
   `Logo.png` stays: the usage report uses it (`usageReportPdf.tsx:188`).

9. **A zero-height anchor before the considerations** (`presenceAnchor`, found while applying): the
   header's extra 34 pt of top padding put a considerations block that opens with a heading
   exactly at the bottom of a scope page's first page, where the heading stayed alone. react-pdf
   moves a block whose `minPresenceAhead` doesn't fit only when an element precedes it in its
   container, and the considerations' container starts with it. An empty `View` of height 0 first
   in that container gives it that predecessor. The sweeps of the "considerations longer than a
   page" tests were shifted by the same 34 pt.

API contract, data shape, cross-stack wiring: N/A — web only; no route, model or env var.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `utils/report/sections.tsx` | An unbreakable block taller than a page breaks the layout; considerations must stay breakable. | `report.test.tsx:1113` ("never puts a long paragraph in an unbreakable block") |
| `utils/report/sections.tsx` | react-pdf keeps only its last 30 images; caching the map images evicted the cover's and started extra workers in a ZIP. | comment at `sections.tsx:820-823` |
| `utils/report/sections.tsx` | Removing the index must remove every anchor `id` with it (no dangling link target). | `report.test.tsx:172-184` |
| `utils/report/styles.ts` | The map image's box is fixed to the API's 640×420 ratio; more top padding must not push the map page to two pages. | `styles.ts:3-7` |
| `utils/report/styles.ts` | The fixed footer needs `paddingBottom: 60`; the header needs the same for the top. | `styles.ts:83-84` |
| `utils/report/assets.ts` | Asset URLs must be absolute to resolve in the worker. | `assets.ts:1-4` |
| `components/reusable/Header/HeaderBrand.tsx` | Its tests check the logo by language. | `HeaderBrand.test.tsx` |
| `public/images/report/*` | react-pdf fails the whole render on an undecodable image (WebP/SVG). | react-pdf `Image` docs; `pdfLayout.tsx:30-33` |
| locales `reportGeneration.json` | Parity test on keys in one locale. | `src/locales/locales.test.ts` |
| `utils/report.test.tsx`, `reportAcceptance.test.tsx` | Cover text assertions ("Polígonos : 3", "País de origen : …", "Versión de Monbo : 2.1.0") change with the layout. | `report.test.tsx:148-170`, `reportAcceptance.test.tsx:267-271` |

`typeScale.test.ts` exempts `utils/report/` (CLAUDE.md, "Web"), so the PDF's point sizes are free.

## Signal tracing

N/A — no marker, state or verdict is introduced.

## Risks / Trade-offs

- [The cover image adds ~100 KB to every PDF, and a large report's ZIP has one PDF per farm] → the
  JPEG is capped at 120 KB by a test; react-pdf caches it across the ZIP's renders in the worker.
- [More top padding can push a farm sheet with many categories onto a second page] → its category
  cards are already unbreakable and the page wraps; page counts are not estimated from layout
  (`utils/reportSize.ts:10-24` counts pages per farm and map).
- [Upper-casing the cover label but not the ID] → the ID stays searchable exactly as the footer and
  the PDF's properties print it.
