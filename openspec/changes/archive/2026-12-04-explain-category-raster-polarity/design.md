## Context

A layer's raster is binary. The API counts only the pixels equal to 1:
`np.nonzero(out_image[0] == 1)` (`apps/api/app/modules/layer_analysis/helpers.py:28`). The mask
fills the pixels outside the farm, and the share of the farm outside the raster is never read,
while the denominator is the farm's whole area (`helpers.py:24-42`). So nodata, 0 and "outside
the raster" all read as "not 1". The web turns `value` into a finding with
`findingRatio` (`apps/web/src/utils/layerResults.ts:27-28`: `value` for `avoid`, `1 - value` for
`required`), and flags it only when it is strictly above the threshold (`layerResults.ts:40-54`,
`88-101`).

None of the admin texts say this:

- The polarity options say "coincide con la capa / queda fuera de la capa"
  (`apps/web/src/locales/es/admin.json`, `categories.form.polarityOptions`). They are rendered at
  `apps/web/src/components/page/admin/CategoryForm.tsx:493-496`.
- The threshold help is one fixed sentence about an undefined "hallazgo"
  (`CategoryForm.tsx:539`, key `admin:categories:form:thresholdHelp`).
- The result texts' captions just repeat "Sin observaciones / Con observaciones"
  (`CategoryForm.tsx:570-572`).
- The card states the polarity with `admin:categories:polarity:<polarity>`
  (`apps/web/src/components/page/admin/CategoryCard.tsx:129`).
- The raster section shows one generic sentence, `admin:raster:intro`
  (`apps/web/src/components/page/admin/RasterUploadSection.tsx:468-470`). It receives only
  `categoryName` (`RasterUploadSection.tsx:248-253`), and the editor passes it at
  `apps/web/src/components/page/admin/AdminLayerEditorPageContent.tsx:249-253`.

`AdminCategory` already has `polarity`: it is in the `AdminCategory` schema of
`apps/api/openapi.json`, and the editor already loads the country's categories (`categories`,
used at `AdminLayerEditorPageContent.tsx:251`). No contract change is needed.

The preview (`apps/web/src/components/page/admin/CategoryPreview.tsx`) classifies its examples
with `layerResult` (`CategoryPreview.tsx:103-109`). It turns a finding back into `value` with
`coverage` (`CategoryPreview.tsx:37-38`) and uses the form's threshold, or the global one when
the form's is invalid (`previewThreshold`, `CategoryPreview.tsx:41-45`).

The Spanish methodology is at 1,399 visible words against the test's cap of 1,400
(`apps/web/src/utils/documentation.test.ts:134-143`). That count was measured in this planning
run with the test's own counter (`documentation.test.ts:186-196`). Only text inside `:::details`
blocks and code blocks is excluded.

## Goals / Non-Goals

**Goals:**

- An admin can tell, from the category editor alone, which pixels (1 or 0) make a farm's finding
  under each polarity, what the threshold is compared with, and when each result text shows.
- The editor's preview draws it: a pixel grid with the finding hatched, its real percentage, and
  its result chip under the form's threshold.
- Whoever uploads a raster knows, for that layer's category, what to paint with 1 and what nodata
  does.
- The methodology says the same thing, in a "More detail" block.

**Non-Goals:**

- Changing the calculation, nodata handling or the classification. There is no third result state.
- Any API or contract change.
- A grid outside the category editor.
- Writing `docs/`: the documenter stage owns it.

## Decisions

### D1. Text keyed by polarity, with a "none" variant

The threshold help and the two result-text helps become polarity-dependent keys, read with the
polarity watched from the form (`useWatch({ name: "polarity" })`):

- `admin:categories:form:thresholdHelpByPolarity:{avoid|required|none}`
- `admin:categories:form:resultHelp:{ok|flagged}:{avoid|required|none}`

`none` covers a new category before a polarity is chosen. It names no pixels, because it can't
know which. The old `thresholdHelp` key is removed in both locales. The new `polarityHelp` key (a
sentence above the two options about the 1s and 0s) and the rewritten `polarityOptions.*.help`
keep their current keys where they exist. The card's `categories.polarity.*` is rewritten in
place.

*Rejected:* one long generic help for all states. It would have to explain both polarities at
once, which is the confusion this change removes.

### D2. The pixel grid is its own component with a geometry module

- `components/page/admin/pixelGridExample.ts` holds no React. It has:
  - `GRID`: a 6×6 matrix of `0 | 1`;
  - `FARM`: a convex polygon in pixel units;
  - `findingPixel(polarity)`, which returns `1` for `avoid` and `0` for `required`, written exactly
    as `polarity === "avoid" ? 1 : 0`;
  - `shareOnOnes()`: the exact share of `FARM`'s area on 1-pixels. It clips the convex polygon
    against each 1-pixel's square (Sutherland–Hodgman) and uses the shoelace area.
- `components/page/admin/PixelGridPreview.tsx` draws an SVG:
  - the pixels, each with its 0 or 1;
  - grid lines;
  - the hatched cells of `findingPixel(polarity)`, clipped to `FARM`;
  - the farm outline;
  - a legend (1-pixel, 0-pixel, farm, finding), with `role="img"` and an `aria-label` that names
    which pixels count.

  Under the drawing it shows a caption with the finding and one `ResultChip` in the UI language.
  Both come from `layerResult(shareOnOnes(), category, t, i18n.language, null)`. `CategoryPreview`
  builds `category` as it does today, and the chip uses the same class rule it already uses
  (`CategoryPreview.tsx:111-123`).
- `CategoryPreview` renders `PixelGridPreview` above its two existing examples, only when a
  polarity is chosen.

Starting geometry, from the mockup the user approved:

- rows top to bottom: `000111 / 001111 / 001110 / 000100 / 000000 / 000000`;
- `FARM = [(0.6,1.4),(4.3,0.9),(4.7,3.5),(2.5,4.7),(0.9,4.1)]`. It was checked convex in this
  run, and its exact share on 1-pixels is 49.35% (so 50.65% under `required`).

Both findings sit above the default thresholds, so the chip shows "with findings" with the global
threshold and flips at a threshold of 50% or more for `avoid`.

*Why compute instead of hard-coding 49%:* the spec asks for true shares. A constant would drift
the first time someone nudges a vertex, and nothing would catch it except the independent test.

*Rejected:* a grid that animates or lets the admin draw. That is cost without clarity.

*Rejected:* replacing the two existing example chips. They show both result texts in both
languages, and their tests pin the threshold behaviour (`CategoryForm.test.tsx:261-283`).

Styling:

- Colors come from existing tokens, not hex literals in the component: the theme (`error` for
  the hatching, the same family as the "with findings" chip) and `FLOW_COLORS`
  (`apps/web/src/components/page/flow/flowStyles.ts:5-30`) for lines and ink. The 1-pixels take
  the category's typed color at low opacity, falling back to `NO_CATEGORY_COLOR` as the chip does
  (`CategoryPreview.tsx:61`).
- SVG text sizes come from `FONT_SIZE` (`apps/web/src/config/typeScale.ts:3`), so
  `typeScale.test.ts` stays green.
- The SVG is fluid (`width: 100%`, `maxWidth` about 260 px) so it fits a 390 px phone.
- The hatch `<pattern>` and `<clipPath>` ids are unique per instance (`useId`), because the
  preview renders once per page.

### D3. The raster section receives the category, not just its name

`RasterUploadSection` gets an optional `category: { name: string; polarity: Polarity } | null`.
The editor resolves it from `categories` and `layer.category_id`, the same lookup as
`categoryName` (`apps/web/src/components/page/admin/adminLayerText.ts:23-30`).

Under `admin:raster:intro` the section renders `admin:raster:guide:{avoid|required}` with
`{{category}}`, through a pure helper `rasterGuideKey(polarity)` in
`components/page/admin/adminLayerText.ts`. With `null` it renders nothing extra. The existing
`categoryName` prop keeps its current use (the publish blocker text). The guide follows the saved
category (`layer.category_id`), matching the spec, because the raster section is only shown for
a saved layer (`AdminLayerEditorPageContent.tsx:243-255`).

*Rejected:* reading the category from the unsaved form. The raster belongs to the saved layer,
and the saved category is what the analysis will apply.

### D4. Methodology: a new `:::details` block, no visible words added

`content/documentation/{es,en}/categories.md` get a second details block, "Más detalle: los 0 y 1
de la capa" / "More detail: the layer's 0s and 1s". It goes after the existing one, with the
content the spec lists. The summary and body don't change, so the visible count stays at 1,399.
The labels must match across languages for the existing parity test
(`documentation.test.ts:253`).

### D5. Copy rules

- Spanish in neutral tú ("pinta", "elige").
- The forest-loss example stays in the `avoid` help (`interface-copy`, "Generic texts do not say
  deforestation", scenario "Example of a category to avoid").
- No other new text says "deforestación".
- "Observación" is the user-facing word for a finding, as today.

### D7. The copy

These strings are final. The coder may fix grammar but not change their meaning. Keys are
relative to the `admin` namespace. `{{finding}}` in the grid caption is
`formatThreshold(100 * findingRatio(shareOnOnes(), polarity), language)` (`numbers.ts:47`),
the exact share, not the chip's rounded text.

| Key | es | en |
|---|---|---|
| `categories.form.polarityHelp` (new) | El raster de cada capa tiene píxeles 1 donde está lo que mide la capa y 0 en el resto. Elige si estar sobre los 1 es lo que se debe evitar o lo permitido. | Each layer's raster has 1-pixels where the layer's subject is and 0-pixels elsewhere. Choose whether lying on the 1s is what to avoid or what is allowed. |
| `categories.form.polarityOptions.avoid.help` | Los 1 marcan lo que una finca no debe tocar, como pérdida de bosque o un área protegida. La observación es la parte de la finca sobre píxeles 1. Los píxeles sin dato y lo que queda fuera del raster cuentan como 0: nunca suman a la observación. | The 1s mark what a farm must not touch, such as forest loss or a protected area. The finding is the part of the farm on 1-pixels. Nodata pixels and anything outside the raster count as 0: they never add to the finding. |
| `categories.form.polarityOptions.required.help` | Los 1 marcan dónde se puede producir, como la frontera agrícola. La observación es la parte de la finca sobre píxeles 0. Los píxeles sin dato y lo que queda fuera del raster también cuentan como 0, así que suman a la observación. | The 1s mark where production is allowed, such as the agricultural frontier. The finding is the part of the farm on 0-pixels. Nodata pixels and anything outside the raster also count as 0, so they add to the finding. |
| `categories.form.thresholdHelpByPolarity.none` | Una finca queda con observaciones cuando la parte que cuenta como observación supera el umbral. Qué parte es depende de qué marcan las capas. | A farm has findings when the part that counts as a finding is above the threshold. Which part that is depends on what the layers mark. |
| `categories.form.thresholdHelpByPolarity.avoid` | Una finca queda con observaciones cuando su parte sobre píxeles 1 supera el umbral. Con umbral 0 %, basta un trozo. | A farm has findings when its part on 1-pixels is above the threshold. With a 0% threshold, any part is enough. |
| `categories.form.thresholdHelpByPolarity.required` | Una finca queda con observaciones cuando su parte sobre píxeles 0, fuera de lo permitido, supera el umbral. Con umbral 0 %, basta un trozo. | A farm has findings when its part on 0-pixels, outside what is allowed, is above the threshold. With a 0% threshold, any part is enough. |
| `categories.form.resultHelp.ok.none` | Se muestra cuando la observación no supera el umbral. | Shown when the finding is not above the threshold. |
| `categories.form.resultHelp.ok.avoid` | Se muestra cuando la parte de la finca sobre píxeles 1 no supera el umbral. | Shown when the part of the farm on 1-pixels is not above the threshold. |
| `categories.form.resultHelp.ok.required` | Se muestra cuando la parte de la finca sobre píxeles 0 no supera el umbral. | Shown when the part of the farm on 0-pixels is not above the threshold. |
| `categories.form.resultHelp.flagged.none` | Se muestra cuando la observación supera el umbral. | Shown when the finding is above the threshold. |
| `categories.form.resultHelp.flagged.avoid` | Se muestra cuando la parte de la finca sobre píxeles 1 supera el umbral. | Shown when the part of the farm on 1-pixels is above the threshold. |
| `categories.form.resultHelp.flagged.required` | Se muestra cuando la parte de la finca sobre píxeles 0 supera el umbral. | Shown when the part of the farm on 0-pixels is above the threshold. |
| `categories.polarity.avoid` (card) | Marca lo que se debe evitar: la parte de una finca sobre píxeles 1 es una observación. | Marks what to avoid: the part of a farm on 1-pixels is a finding. |
| `categories.polarity.required` (card) | Marca lo permitido: la parte de una finca sobre píxeles 0 es una observación. | Marks what is allowed: the part of a farm on 0-pixels is a finding. |
| `categories.form.preview.grid.caption.avoid` | Ejemplo: la observación es la parte de la finca sobre píxeles 1, {{finding}}. | Example: the finding is the part of the farm on 1-pixels, {{finding}}. |
| `categories.form.preview.grid.caption.required` | Ejemplo: la observación es la parte de la finca sobre píxeles 0, {{finding}}. | Example: the finding is the part of the farm on 0-pixels, {{finding}}. |
| `categories.form.preview.grid.label.avoid` | Ejemplo de una finca sobre una capa de 6 × 6 píxeles: su parte sobre píxeles 1 cuenta como observación. | Example of a farm on a 6 × 6 pixel layer: its part on 1-pixels counts as a finding. |
| `categories.form.preview.grid.label.required` | Ejemplo de una finca sobre una capa de 6 × 6 píxeles: su parte sobre píxeles 0 cuenta como observación. | Example of a farm on a 6 × 6 pixel layer: its part on 0-pixels counts as a finding. |
| `categories.form.preview.grid.legend.one` / `.zero` / `.farm` / `.finding` | Píxel 1 / Píxel 0 / Finca / Cuenta como observación | 1-pixel / 0-pixel / Farm / Counts as a finding |
| `raster.guide.avoid` | «{{category}}» marca lo que se debe evitar: pinta con 1 lo que una finca no debe tocar y con 0 el resto. Una finca sobre píxeles 1 tiene una observación. Los píxeles sin dato y las zonas que el raster no cubre cuentan como 0: nunca generan observaciones, así que un hueco en los datos puede esconder una. | "{{category}}" marks what to avoid: paint with 1 what a farm must not touch, and with 0 the rest. A farm on 1-pixels has a finding. Nodata pixels and areas the raster doesn't cover count as 0: they never produce findings, so a gap in the data can hide one. |
| `raster.guide.required` | «{{category}}» marca lo permitido: pinta con 1 toda la zona donde se puede producir y con 0 el resto. Una finca sobre píxeles 0 tiene una observación. Los píxeles sin dato y las zonas que el raster no cubre también cuentan como 0 y generan observaciones: cubre con 1 todo lo permitido. | "{{category}}" marks what is allowed: paint with 1 the whole area where production is allowed, and with 0 the rest. A farm on 0-pixels has a finding. Nodata pixels and areas the raster doesn't cover also count as 0 and produce findings: cover everything allowed with 1. |

`categories.form.thresholdHelp` is removed from both locales.

The methodology block in `categories.md` goes after the existing details block.

Spanish:

````
:::details[Más detalle: los 0 y 1 de la capa]
Cada capa es un raster: sus píxeles valen **1** donde está lo que la capa representa y **0** en el resto. El raster no dice si eso es bueno o malo; lo dice la categoría:

```
lo que se debe evitar:  observación = parte de la finca sobre píxeles 1
lo permitido:           observación = parte de la finca sobre píxeles 0
```

Los píxeles sin dato, y la parte de la finca fuera de la zona que cubre la capa, cuentan como 0: en lo que se debe evitar nunca suman a la observación, y en lo permitido sí suman. Una finca completamente fuera de la capa sigue quedando sin dato (N/D).
:::
````

English:

````
:::details[More detail: the layer's 0s and 1s]
Each layer is a raster: its pixels are **1** where the layer's subject is and **0** elsewhere. The raster doesn't say whether that is good or bad; the category does:

```
what to avoid:     finding = part of the farm on 1-pixels
what is allowed:   finding = part of the farm on 0-pixels
```

Nodata pixels, and the part of the farm outside the area the layer covers, count as 0: under what to avoid they never add to the finding, and under what is allowed they do. A farm entirely outside the layer is still no data (N/A).
:::
````

### D6. One change, above the 15-file guideline

The change touches about 18 files. It stays as one change for three reasons:

- It is one explanation, the raster's 0 and 1 against the polarity, told in three places that
  must use the same words. Splitting it would let the editor, the raster section and the
  methodology drift between two commits that only read correctly together.
- Eight of the files are pairs: two locales, two Markdown files, and a test beside each
  component.
- No file carries logic beyond `pixelGridExample.ts` (a pure geometry module) and a key lookup.

The tasks stay under 20.

## Data shape / API contract / cross-stack wiring

N/A: web-only texts and one presentational component. `AdminCategory.polarity` already exists.
Nothing reaches the API.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `components/page/admin/CategoryPreview.tsx` | Classifying outside `layerResult` inverts a polarity without any error, and a farm smaller than a pixel was recently made `unknown` through `scale`. Passing a non-null scale would hide the chip. | `layerResults.ts:1-3` (one classifier); `f0e20e47` (#223) |
| `components/page/admin/CategoryForm.tsx` | Field locks: the polarity is read-only with published layers. The new help must render for a locked polarity too, and reflect the saved value. | `CategoryForm.test.tsx:138` |
| `components/page/admin/RasterUploadSection.tsx` | The section remounts on a language change and hands over its state (`RasterUploadSection.tsx:264-271`). A new prop must not enter the handed-over state. The intro uses `fontSize: 14`, which is on the scale. | `RasterUploadSection.tsx:264-271`, `468` |
| `components/page/admin/AdminLayerEditorPageContent.tsx` | `categories` may be null (load error) or unreadable. The lookup must yield `null`, not throw. | `AdminLayerEditorPageContent.tsx:207-216` |
| `components/page/admin/CategoryCard.tsx` | None known beyond the text key. | `git log` shows only #151 and #142 |
| `locales/{es,en}/admin.json` | A key in one locale only fails parity, and a literal key in the wrong namespace fails `interface-copy`, "Literal keys exist in the namespace they name". | `locales.test.ts`; `openspec/specs/interface-copy/spec.md:83` |
| `content/documentation/{es,en}/categories.md` | 1 word of headroom under the 1,400 cap. Details labels must match across languages. The deforestation example labels are pinned by `methodology-documentation`. | `documentation.test.ts:134-143`, `253`; `openspec/specs/methodology-documentation/spec.md:322-357` |
| new `PixelGridPreview.tsx` / `pixelGridExample.ts` | New font sizes off the scale fail `typeScale.test.ts`. Duplicate SVG ids across instances break the hatching. | `apps/web/src/config/typeScale.test.ts` |

## Signal tracing

N/A: the change introduces no signal between stages or systems. It adds texts and a drawing that
only a person reads.

## Risks / Trade-offs

- **Longer form.** More help text makes the editor longer. Mitigation: one sentence per help, and
  the grid sits in the sticky preview, not in the form.
- **The example can mislead about scale.** A 6×6 grid isn't a real raster. Mitigation: the
  caption calls it an example.
- **Explaining instead of fixing nodata.** A `required` raster with gaps will still flag farms.
  This was the user's choice. The texts make it visible instead of silent.
- **Alternatives rejected:** changing nodata handling (it changes the numbers and the numeric
  baseline, and it is out of scope); a third "partly no data" state (the user declined it).
