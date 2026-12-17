Copy is final in `design.md` D7. Run tests from `apps/web` with
`pnpm exec vitest run <path>`.

Every tripwire below is a **fix tripwire**: it pins behaviour this change adds, so it is red
before the change (the module, key or text does not exist yet). Falsify each with its mutant
through `falsify.mjs` on the post-change tree.

Groups 1, 2 and 3 write disjoint files, except the two locale files, which groups 2 and 3 both
extend. Group 4 writes only Markdown and its test, and is disjoint from the rest.

## 1. Pixel-grid geometry

Files: apps/web/src/components/page/admin/pixelGridExample.ts, apps/web/src/components/page/admin/pixelGridExample.test.ts

- [x] 1.1 Create `pixelGridExample.ts` with:
  - `GRID` (6×6, rows `000111 / 001111 / 001110 / 000100 / 000000 / 000000`);
  - `FARM` (`[[0.6,1.4],[4.3,0.9],[4.7,3.5],[2.5,4.7],[0.9,4.1]]`, in pixel units, x to the right
    and y down);
  - `findingPixel(polarity)`, written exactly as `polarity === "avoid" ? 1 : 0`;
  - `shareOnOnes()`: the exact share of `FARM`'s area on 1-pixels. It clips the convex `FARM`
    against each pixel square with Sutherland–Hodgman and uses the shoelace area. The 1-pixels
    are selected with the literal expression `cell === 1`.

  No React and no i18n.
- [x] 1.2 Test `pixelGridExample.test.ts`:
  - (a) `shareOnOnes()` is within 1e-9 of 0.493531515 (the value worked in planning);
  - (b) it matches an independent estimate (sample a 600×600 point lattice inside the 6×6 square,
    count the points inside `FARM` with ray casting and those also on a `GRID` 1-cell) within
    0.005;
  - (c) `findingPixel("avoid") === 1` and `findingPixel("required") === 0`;
  - (d) `FARM` is convex (cross products share a sign).

  Mutants on `pixelGridExample.ts`: find `polarity === "avoid" ? 1 : 0`, replace
  `polarity === "avoid" ? 0 : 1` (turns (c) red); find `cell === 1`, replace `cell === 0`
  (turns (a) and (b) red).

## 2. Category editor, preview grid and card

Files: apps/web/src/components/page/admin/PixelGridPreview.tsx, apps/web/src/components/page/admin/CategoryPreview.tsx, apps/web/src/components/page/admin/CategoryForm.tsx, apps/web/src/components/page/admin/CategoryCard.tsx, apps/web/src/components/page/admin/CategoryForm.test.tsx, apps/web/src/components/page/admin/AdminCategoriesPageContent.test.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 2.1 Add the `admin` keys of D7 that the category editor, grid and card use, in both locales.
  Rewrite `categories.polarity.*` and `categories.form.polarityOptions.*.help` in place, and
  remove `categories.form.thresholdHelp`.
- [x] 2.2 Build `PixelGridPreview.tsx` as D2 describes. It takes the preview's `category`
  (`LayerCategory`).
  - The SVG has `role="img"` with `aria-label` from `categories.form.preview.grid.label.<polarity>`.
  - Each cell `<rect>` carries `data-value="0|1"`. Each hatched cell carries `data-finding`.
    Hatched cells are selected with the literal expression `cell === findingPixel(polarity)`
    and clipped to `FARM`.
  - Each cell's digit is drawn with `FONT_SIZE`.
  - It has a legend of four items, and the caption `categories.form.preview.grid.caption.<polarity>`
    with `{{finding}}` from `formatThreshold(100 * findingRatio(shareOnOnes(), polarity), language)`.
  - It has one `ResultChip` in the UI language, from
    `layerResult(shareOnOnes(), category, t, i18n.language, null)`, chosen by `resultClass` as
    `CategoryPreview` does today.
  - Pattern and clip ids come from `useId`.
  - Colors come from theme, `FLOW_COLORS` or the category color. No new hex literal.
- [x] 2.3 In `CategoryPreview.tsx`, render `PixelGridPreview` above the two existing examples
  when `category` is not null. The existing examples stay unchanged.
- [x] 2.4 In `CategoryForm.tsx`:
  - add `categories.form.polarityHelp` under the polarity question;
  - watch `polarity`;
  - render the threshold help as
    `` t(`admin:categories:form:thresholdHelpByPolarity:${polarity ?? "none"}`) ``;
  - under each result-text caption, render
    `` t(`admin:categories:form:resultHelp:${kind}:${polarity ?? "none"}`) ``.

  The help must also render, with the saved polarity, when the polarity is locked.
- [x] 2.5 Tests in `CategoryForm.test.tsx`, with the en locale:
  - (a) Grid hatching. `avoid` → every `[data-finding]` cell has `data-value="1"`, and there is
    at least one. `required` → all are `"0"`. No polarity → no element with role `img` named
    after the grid label. Mutant: in `PixelGridPreview.tsx`, find
    `cell === findingPixel(polarity)`, replace `cell !== findingPixel(polarity)`.
  - (b) The threshold flips the grid chip. With `avoid` and the global threshold 0, the grid
    region shows the "with findings" label ("Outside" in the existing fixture). With an own
    threshold of `"50"` it shows "Inside". Mutant: in `PixelGridPreview.tsx`, find
    `layerResult(shareOnOnes(),`, replace `layerResult(1,`.
  - (c) Caption. Pin the exact rendered caption for `avoid` (`…on 1-pixels, 49.35%`) and for
    `required` (`…on 0-pixels, 50.65%`), whatever `formatThreshold` renders. Mutant: in
    `PixelGridPreview.tsx`, find `findingRatio(shareOnOnes(), polarity)`, replace
    `findingRatio(shareOnOnes(), "avoid")`.
  - (d) Threshold help. With no polarity it shows the `none` text. After choosing "What is
    allowed" it shows the `required` text with "0-pixels". Mutant: in `CategoryForm.tsx`, find
    `` thresholdHelpByPolarity:${polarity ?? "none"} ``, replace `thresholdHelpByPolarity:none`.
  - (e) Result help. After choosing "What to avoid", the "with findings" help reads "Shown when
    the part of the farm on 1-pixels is above the threshold." Mutant: in `CategoryForm.tsx`, find
    `` resultHelp:${kind}:${polarity ?? "none"} ``, replace `` resultHelp:${kind}:none ``.
  - (f) Locked polarity. The existing locked-category fixture (`CategoryForm.test.tsx:138`)
    shows the help of its saved polarity. It shares 2.5(d)'s mutant.
- [x] 2.6 Test in `AdminCategoriesPageContent.test.tsx`: an `avoid` card shows "Marks what to
  avoid: the part of a farm on 1-pixels is a finding." and a `required` card shows "…on
  0-pixels…". Mutant: in `apps/web/src/locales/en/admin.json`, find
  `the part of a farm on 1-pixels is a finding`, replace `the part of a farm on 0-pixels is a
  finding`.

## 3. Raster section explains what to paint with 1

Files: apps/web/src/components/page/admin/adminLayerText.ts, apps/web/src/components/page/admin/adminLayerText.test.ts, apps/web/src/components/page/admin/RasterUploadSection.tsx, apps/web/src/components/page/admin/RasterUploadSection.test.tsx, apps/web/src/components/page/admin/AdminLayerEditorPageContent.tsx, apps/web/src/components/page/admin/AdminLayerPages.test.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 3.1 Add `raster.guide.avoid` and `raster.guide.required` from D7 in both locales.
- [x] 3.2 In `adminLayerText.ts`, add:
  - `rasterGuideKey(polarity)`, returning exactly `` `admin:raster:guide:${polarity}` ``;
  - `layerCategoryFor(categories, categoryId, language)`, returning `{ name, polarity }` (name localized as
    `categoryName` does) or `null` when `categories` is null or has no such id.
- [x] 3.3 `RasterUploadSection` takes an optional `category: { name: string; polarity: Polarity } |
  null`. Below the intro it renders
  `{category && (<Text …>{t(rasterGuideKey(category.polarity), { category: category.name, ...AS_TEXT })}</Text>)}`,
  with the intro's style. The guard is written literally as `{category && (`. The prop does not
  enter the handed-over state.
- [x] 3.4 In `AdminLayerEditorPageContent.tsx`, pass
  `category={layerCategoryFor(categories, layer.category_id, i18n.language)}` to
  `RasterUploadSection`.
- [x] 3.5 Test `adminLayerText.test.ts` (new):
  - `rasterGuideKey("avoid")` and `rasterGuideKey("required")` return their keys. Mutant: find
    `` `admin:raster:guide:${polarity}` ``, replace `` `admin:raster:guide:avoid` ``.
  - `layerCategoryFor` returns `null` for null categories and for an unknown id, and the localized
    name and polarity otherwise. Mutant: find `?? null` (or the equivalent early return) and make
    it return the first category. The coder pins the exact find string once written.
- [x] 3.6 Test `RasterUploadSection.test.tsx`:
  - a `required` category named "Agricultural frontier" shows the required guide naming it,
    including "cover everything allowed with 1";
  - `avoid` shows "a gap in the data can hide one";
  - `null` shows neither.

  Mutant: find `{category && (`, replace `{false && (`.
- [x] 3.7 Test `AdminLayerPages.test.tsx`: the editor of a layer whose category is a `required`
  category of the mocked `GET /admin/categories` shows the required guide in the raster section.
  Mutant: in `AdminLayerEditorPageContent.tsx`, find
  `category={layerCategoryFor(categories, layer.category_id, i18n.language)}`, replace
  `category={null}`.
- [x] 3.8 Check that groups 1–3 pass the repo checks: `locales.test.ts`, `typeScale.test.ts` and
  the `interface-copy` checks are green. No key is in one locale only, and no font size is off the
  scale.
- [x] 3.9 From `apps/web`, `pnpm exec tsc --noEmit` and `pnpm run lint` are clean.

## 4. Methodology: the layer's 0s and 1s

Files: apps/web/src/content/documentation/es/categories.md, apps/web/src/content/documentation/en/categories.md, apps/web/src/utils/documentation.test.ts

- [x] 4.1 Append the D7 details block to `es/categories.md` and `en/categories.md`, after the
  existing details block. Change nothing outside the block.
- [x] 4.2 Test in `documentation.test.ts`. For each locale, the categories section has a details
  block labelled "Más detalle: los 0 y 1 de la capa" / "More detail: the layer's 0s and 1s",
  whose text contains "1" and "0" pixels, "sin dato" / "Nodata" and "N/D" / "N/A". The existing
  1,400-word test stays green. Mutant: in `es/categories.md`, find
  `:::details[Más detalle: los 0 y 1 de la capa]`, replace `:::details[Más detalle: la capa]`.
