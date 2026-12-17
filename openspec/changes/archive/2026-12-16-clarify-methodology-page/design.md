## Context

The page renders one Markdown file per section and language with `react-markdown` and two plugins (`apps/web/src/components/page/documentation/DocumentationMarkdown.tsx:30`). It has no table support. The Spanish text outside the "More detail" blocks is capped at 1,400 words by a test (`apps/web/src/utils/documentation.test.ts:150`) and stands at 1,399 today; with this change it is about 1,360.

The change has 17 files because each of the four sections it edits has a Spanish and an English file that a test compares. The edits are text; splitting them would only separate the two halves of the same copy.

## Goals / Non-Goals

**Goals:** a producer can follow the example without a calculator, sees what "what is allowed" means without opening a block, and knows when the EUDR articles were checked.

**Non-Goals:** see the proposal.

## Decisions

### 1. The percentage in the body, Gauss in one block

The body keeps one formula in words, the rule for a cut pixel, the diagram and the sum. The section "¿Cómo se mide cada superficie?" (`calculation.md:31-41`) goes away, and its text joins the former "La fórmula de Gauss paso a paso" block, renamed "Más detalle: cómo se mide la superficie de cada trozo" / "More detail: how the area of each piece is measured". The number of blocks doesn't change.

QA's text writes the formula in m². This change says "superficie" instead: some layers are in degrees (`calculation.md:95`), so the formula's two areas aren't always in m². The example, on a 30 m layer, is in m².

### 2. One diagram for both languages, to scale

New file `apps/web/public/images/documentation/farm_percentage_example.svg`. Its shapes are drawn in metres inside a scaled group, with y growing down:

| id | Corners (m) | Area |
|---|---|---|
| `farm` | (15, 10) (135, 50) (115, 130) (25, 118) | 10,000 m² |
| `pixel-1` | (30, 30) (60, 30) (60, 60) (30, 60) | 900 m² |
| `pixel-2` | (60, 60) (90, 60) (90, 90) (60, 90) | 900 m² |
| `piece` | (30, 30) (60, 30) (60, 25) (30, 15) | 300 m² |

The piece is the same trapezoid (15 m and 5 m high, 30 m wide) as in `loss_pixel_partial.svg` and `gauss_area_formula.svg`, so the "More detail" block measures the piece the reader just saw. The part of the third pixel outside the farm is dashed. The labels are "900 m²" twice, "300 m²", "1 ha" and "30 m": no words, so both languages share the file. QA asked for "300 m² dentro" and the sum under the drawing: the alternative text and the code block right below say both. Rejected: one SVG per language, which can drift apart for two words.

Test: it reads the SVG and measures each polygon by its id.

### 3. Tables with `remark-gfm`

Add `remark-gfm` `^4.0.1` to `apps/web/package.json` and to the plugins of the page's own sections. The table gets components with the page's styles, inside a box with `overflowX: "auto"`. Cells use 14 px (`FONT_SIZE` of `config/typeScale.ts`).

Rejected: a hand-made table component in `CategoryBlock` style (the text would leave the Markdown), and raw HTML in the Markdown (the spec forbids it). `ConsiderationsMarkdown` keeps no plugins: the layers' considerations, written by admins, don't change.

`remark-gfm` also turns `~text~` into strikethrough, bare addresses into links and `[^1]` into footnotes. No section uses any of them (checked with `grep` on both languages).

### 4. The rule at a 0% threshold

`CategoryBlock.tsx:77` picks the key `rules.<polarity>.okAtZero` ("dentro de la capa: {{threshold}}") when `category.thresholdPercentage === 0`, and `ok` otherwise. The rule of the result with findings ("más de 0%") doesn't change. Rejected: i18next's `_zero` plural form, which needs a `count` that isn't a count.

### 5. The EUDR date

The block starts with: "Artículos revisados contra el [texto consolidado](https://eur-lex.europa.eu/eli/reg/2023/1115/2026-09-18) del Reglamento (UE) 2023/1115 vigente al 18 de septiembre de 2026."

The articles were checked again for this change on 16 December 2026: the page of EUR-Lex gives 18 September 2026 as the current version, and articles 2(4), 2(28), 3(b), 4(2), 9(1)(c), (d) and (g), 10(1) and 10(2)(c) say what the block says they do.

The date is the version's, not the day of the check: the reader can compare it with the linked text. A test takes the date from the link's address, formats it with `Intl.DateTimeFormat` (`es-CL`, `en-US`, `timeZone: "UTC"`) and looks for it in the text.

### 6. "Parcela" and "polígono"

Only `calculation.md` and `area.md` use "polígono" as the unit's name. `validation.md`, `upload.md` and `limits.md` use it for the shape or quote the app, so they don't change for this.

## Data, API, cross-stack wiring

N/A: text, one component and one image.

## Signal tracing

N/A: the change adds no signal between stages.

## Hazards

- `es/calculation.md`, `en/calculation.md`: tests look for "900 m²", "No evaluable", the signs in the details blocks and the "0% y < 0,1%" sentence (`documentation.test.ts:156,231`, `MethodologyDocument.test.tsx:274-288`). Keep those blocks as they are.
- `es/categories.md`, `en/categories.md`: a test fails on "la parte fuera" / "the part outside" (`MethodologyDocument.test.tsx:269`). The table says "la parte de la parcela fuera de la capa".
- `es/limits.md`, `en/limits.md`: the block must keep "2023/1115" (`documentation.test.ts:332`).
- `es/area.md`, `en/area.md`: no known hazard.
- `locales/{es,en}/methodology.json`: `locales.test.ts` fails on a key in only one language.
- `CategoryBlock.tsx`: no known hazard.
- `DocumentationMarkdown.tsx`: `config/typeScale.test.ts` fails on a font size off the scale.
- `package.json`, `pnpm-lock.yaml`: PR #279 (dependabot) edits both; whoever merges second regenerates the lockfile. CI installs with a frozen lockfile.
- `farm_percentage_example.svg`: new.

## Risks / Trade-offs

- A new dependency for one table. It is the plugin `react-markdown` documents for tables, and the next table in the docs needs nothing else.
- When the EU publishes a new consolidated version, the date stays at the last one checked. That is what it says.

## Exact copy

The four files per language (`calculation`, `categories`, `limits`, `area`) change exactly like this:

````diff
--- en/area.md
+++ en/area.md
@@ -1,18 +1,18 @@
 ## Farm area
 
 :::summary
-- A polygon's area is **calculated** from its coordinates, on the Earth's real shape.
-- A point uses its **declared area**.
+- A farm's area is **calculated** from its boundary's coordinates, on the Earth's real shape.
+- If the farm is a point, its **declared area** is used.
 - It is the area in hectares shown in the tables and the report, and overlaps are measured with it.
 :::
 
-### How is a polygon's area calculated?
+### How is a farm's area calculated?
 
 From its coordinates, not from the declared area. It is measured on the **Earth's ellipsoid** (WGS84, the GPS model of the Earth), without a flat map, which would distort areas depending on the region. The calculation adds, for each edge of the boundary, the area between that edge and the equator: the same idea as Gauss's area formula (see [How we calculate](#calculation)), on the curved Earth.
 
 **Holes are subtracted** and **parts are added**: a 10 ha farm with a 1 ha lagoon measures 9 ha.
 
-### And a point's area?
+### And if the farm is a point?
 
 It uses the **declared area** (see [Farm upload](#upload)). For overlaps and the territorial analysis it is treated as a **circle** with that area: a 1 ha point gets a radius of about 56 m.
 
--- en/calculation.md
+++ en/calculation.md
@@ -1,8 +1,8 @@
 ## How we calculate
 
 :::summary
-- Each polygon is crossed with each layer. The result is **what percentage of its area coincides with the layer**.
-- A pixel the polygon only partly covers counts only by that part.
+- Each farm is crossed with each layer. The result is **what percentage of its area coincides with the layer**.
+- A pixel the farm only partly covers counts only by that part.
 - The layer's category says whether that percentage is a finding (see [Layer categories](#categories)).
 :::
 
@@ -13,33 +13,22 @@
 ### How is the percentage calculated?
 
 ```
-% of the polygon = area that coincides with the layer / total area of the polygon × 100
+% = area of the farm that coincides with the layer ÷ total area of the farm × 100
 ```
 
-Each marked pixel **counts only by the part of it inside the polygon**.
+If the farm's boundary cuts a pixel, **only the part inside counts**.
 
-For example, on a deforestation layer, a 1 ha farm (10,000 m²) on 30 m pixels (900 m²) fully covers 2 pixels with loss, and its boundary leaves 300 m² of a third one inside:
+For example, on a deforestation layer with 30 × 30 m pixels (900 m² each), a 1 ha farm (10,000 m²) fully covers 2 pixels with loss, and its boundary leaves 300 m² of a third one inside:
 
-![A 900 m² pixel with loss cut by the farm's boundary: 300 m² lie inside the farm](/images/documentation/loss_pixel_partial.svg)
+![A 1 ha farm on the layer's pixels: it fully covers two 900 m² pixels with loss and, of a third one cut by its boundary, 300 m² lie inside](/images/documentation/farm_percentage_example.svg)
 
 ```
-% of the farm = (2 × 900 + 300) / 10,000 × 100 = 21%
+900 + 900 + 300 = 2,100 m² with loss
+2,100 of 10,000 m² = 21%
 ```
 
 In a category such as Deforestation, a farm above its category's threshold is shown as **"Requires verification"** on that layer; at the threshold or less, as **"No loss detected"**. Each category's threshold is in [Layers by country](#layers); a category without its own uses the general one, {{deforestationThreshold}}.
 
-### How is each area measured?
-
-Each piece of a pixel inside the polygon, and the polygon itself, is a polygon given by its corners. Its area is calculated with **Gauss's area formula** (or shoelace formula):
-
-```
-A = ½ · | Σ (xᵢ · yᵢ₊₁ − xᵢ₊₁ · yᵢ) |
-```
-
-The corners are taken in order. Each edge forms a triangle with the origin (0, 0), which adds when the edge goes one way and subtracts when it comes back the other way. What lies outside the polygon is added and subtracted, so it cancels out: only the area inside remains. That is why it works for any shape, like the irregular piece of a cut pixel.
-
-![The 300 m² piece split into the triangles its edges form with the origin: 75 m² and 225 m²](/images/documentation/gauss_area_formula.svg)
-
 ### Why does N/A appear?
 
 A farm gets **no data (N/A)**, instead of 0%, when it can't be measured:
@@ -54,10 +43,22 @@
 A farm smaller than one pixel (under 900 m² with 30 m pixels) is **Not assessable**: it counts as no data and should be verified with higher-resolution imagery.
 :::
 
-:::details[More detail: Gauss's formula step by step]
-The 300 m² piece of the example has its corners at (0, 0), (30, 0), (30, 5) and (0, 15), in metres. Each edge adds one term:
+:::details[More detail: how the area of each piece is measured]
+The farm and each piece of a pixel inside it are polygons: they are given by their corners. Their area is calculated with **Gauss's area formula** (or shoelace formula):
 
 ```
+A = ½ · | Σ (xᵢ · yᵢ₊₁ − xᵢ₊₁ · yᵢ) |
+```
+
+The corners are taken in order. Each edge forms a triangle with the origin (0, 0), which adds when the edge goes one way and subtracts when it comes back the other way. What lies outside is added and subtracted, so it cancels out: only the area inside remains. That is why it works for any shape, like the irregular piece of a cut pixel.
+
+The 300 m² piece of the example has its corners at (0, 0), (30, 0), (30, 5) and (0, 15), in metres:
+
+![A 900 m² pixel with loss cut by the farm's boundary: the 300 m² piece inside, with its corners' coordinates](/images/documentation/loss_pixel_partial.svg)
+
+Each edge adds one term:
+
+```
 edge                xᵢ · yᵢ₊₁ − xᵢ₊₁ · yᵢ
 (0, 0)  → (30, 0)    0 · 0  − 30 · 0  =   0
 (30, 0) → (30, 5)   30 · 5  − 30 · 0  = 150
@@ -68,7 +69,11 @@
 A = ½ · 600 = 300 m²
 ```
 
-The two edges through the origin form no triangle and add 0. The other two give the triangles in the drawing: ½ · 150 = 75 m² and ½ · 450 = 225 m². The farm's area is calculated the same way, one closed outline at a time: the formula gives the area of each part's outer boundary and of each hole, the holes are subtracted from their part and the parts are added up. A 10 ha farm with a 1 ha hole measures 9 ha.
+The two edges through the origin form no triangle and add 0. The other two give the triangles in the drawing: ½ · 150 = 75 m² and ½ · 450 = 225 m².
+
+![The 300 m² piece split into the triangles its edges form with the origin: 75 m² and 225 m²](/images/documentation/gauss_area_formula.svg)
+
+The farm's area is calculated the same way, one closed outline at a time: the formula gives the area of each part's outer boundary and of each hole, the holes are subtracted from their part and the parts are added up. A 10 ha farm with a 1 ha hole measures 9 ha.
 :::
 
 :::details[More detail: the limit of the method]
--- en/categories.md
+++ en/categories.md
@@ -8,8 +8,13 @@
 
 Each category has a name, icon, color, threshold and the texts of its two results, and marks one of two things:
 
-- **What to avoid** (forest loss, protected areas): the finding is the percentage of the farm that coincides with the layer.
-- **What is allowed** (agricultural frontier): the finding is what falls outside, but the part inside is always shown.
+| The category marks… | What to avoid | What is allowed |
+| --- | --- | --- |
+| Examples | Forest loss, protected areas | Agricultural frontier |
+| What a finding is | The part of the farm inside the layer | The part of the farm outside the layer |
+| Which percentage is shown | The part inside | The part inside |
+
+For example, 80% of a farm is inside the agricultural frontier. Monbo shows that **80%**; the finding is the **20%** that falls outside. With a threshold of 0%, the farm has findings.
 
 ### When does a farm have findings?
 
--- en/limits.md
+++ en/limits.md
@@ -7,7 +7,9 @@
 :::
 
 :::details[More detail: what the report proves for the EUDR]
-Regulation (EU) 2023/1115 ([consolidated text](https://eur-lex.europa.eu/eli/reg/2023/1115/2026-09-18)). The operator submits the due diligence statement and answers for it: the report is information the operator can use in that work.
+Articles checked against the [consolidated text](https://eur-lex.europa.eu/eli/reg/2023/1115/2026-09-18) of Regulation (EU) 2023/1115 in force on September 18, 2026.
+
+The operator submits the due diligence statement and answers for it: the report is information the operator can use in that work.
 
 **It gives**
 
--- es/area.md
+++ es/area.md
@@ -1,18 +1,18 @@
 ## Superficie de las parcelas
 
 :::summary
-- La superficie de un polígono se **calcula** a partir de sus coordenadas, sobre la forma real de la Tierra.
-- Un punto usa la **superficie declarada**.
+- La superficie de una parcela se **calcula** a partir de las coordenadas de su borde, sobre la forma real de la Tierra.
+- Si la parcela es un punto, se usa la **superficie declarada**.
 - Es la superficie en hectáreas de las tablas y del reporte, y con ella se miden los traslapes.
 :::
 
-### ¿Cómo se calcula la superficie de un polígono?
+### ¿Cómo se calcula la superficie de una parcela?
 
 A partir de sus coordenadas, no de la superficie declarada. Se mide sobre el **elipsoide terrestre** (WGS84, el modelo de la Tierra del GPS), sin pasar por un mapa plano, que deformaría las superficies según la zona. El cálculo suma, por cada lado del borde, la superficie entre ese lado y el ecuador: la misma idea que la fórmula de Gauss (ver [Cómo calculamos](#calculation)), sobre la Tierra curva.
 
 Se **restan los huecos** y se **suman las partes**: una parcela de 10 ha con una laguna de 1 ha mide 9 ha.
 
-### ¿Y la superficie de un punto?
+### ¿Y si la parcela es un punto?
 
 Usa la **superficie declarada** (ver [Carga de las parcelas](#upload)). Para los traslapes y el análisis territorial se trata como un **círculo** con esa superficie: un punto de 1 ha recibe un radio de unos 56 m.
 
--- es/calculation.md
+++ es/calculation.md
@@ -1,8 +1,8 @@
 ## Cómo calculamos
 
 :::summary
-- Cada polígono se cruza con cada capa. El resultado es **qué porcentaje de su superficie coincide con la capa**.
-- Un píxel que el polígono cubre solo en parte cuenta solo por esa parte.
+- Cada parcela se cruza con cada capa. El resultado es **qué porcentaje de su superficie coincide con la capa**.
+- Un píxel que la parcela cubre solo en parte cuenta solo por esa parte.
 - La categoría de la capa dice si ese porcentaje es una observación (ver [Categorías de capas](#categories)).
 :::
 
@@ -13,33 +13,22 @@
 ### ¿Cómo se calcula el porcentaje?
 
 ```
-% del polígono = área que coincide con la capa / área total del polígono × 100
+% = superficie de la parcela que coincide con la capa ÷ superficie total de la parcela × 100
 ```
 
-Cada píxel marcado **cuenta solo por la parte que queda dentro del polígono**.
+Si el borde de la parcela corta un píxel, **cuenta solo la parte que queda dentro**.
 
-Por ejemplo, en una capa de deforestación, una parcela de 1 ha (10.000 m²) sobre píxeles de 30 m (900 m²) cubre entera 2 píxeles con pérdida, y su borde deja dentro 300 m² de un tercero:
+Por ejemplo, en una capa de deforestación con píxeles de 30 × 30 m (900 m² cada uno), una parcela de 1 ha (10.000 m²) cubre completos 2 píxeles con pérdida, y su borde deja dentro 300 m² de un tercero:
 
-![Un píxel con pérdida de 900 m² cortado por el borde de la parcela: dentro de la parcela quedan 300 m²](/images/documentation/loss_pixel_partial.svg)
+![Una parcela de 1 ha sobre los píxeles de la capa: cubre completos dos píxeles con pérdida de 900 m² y, de un tercero que corta su borde, quedan dentro 300 m²](/images/documentation/farm_percentage_example.svg)
 
 ```
-% de la parcela = (2 × 900 + 300) / 10.000 × 100 = 21%
+900 + 900 + 300 = 2.100 m² con pérdida
+2.100 de 10.000 m² = 21%
 ```
 
 En una categoría como Deforestación, una parcela sobre el umbral de su categoría se muestra como **«Requiere verificación»** en esa capa; con el umbral o menos, como **«Sin pérdida detectada»**. Los umbrales están en [Capas por país](#layers); sin uno propio, se usa el general, {{deforestationThreshold}}.
 
-### ¿Cómo se mide cada superficie?
-
-El polígono y cada trozo de píxel dentro de él se definen por sus esquinas. Su superficie se calcula con la **fórmula del área de Gauss** (o del cordón de zapato):
-
-```
-A = ½ · | Σ (xᵢ · yᵢ₊₁ − xᵢ₊₁ · yᵢ) |
-```
-
-Se recorren las esquinas en orden; cada lado forma un triángulo con el origen (0, 0), que suma si el lado avanza en un sentido y resta si vuelve en el otro. Lo de fuera se suma y se resta, así que se anula: solo queda la superficie de adentro. Por eso sirve para cualquier forma, como un píxel cortado.
-
-![El trozo de 300 m² dividido en los triángulos que forman sus lados con el origen: 75 m² y 225 m²](/images/documentation/gauss_area_formula.svg)
-
 ### ¿Por qué aparece N/D?
 
 Una parcela queda **sin dato (N/D)**, en lugar de 0%, cuando no se puede medir:
@@ -54,10 +43,22 @@
 Una parcela más chica que un píxel (menos de 900 m² con píxeles de 30 m) queda **No evaluable**: cuenta como sin dato y conviene verificarla con imágenes de mayor resolución.
 :::
 
-:::details[Más detalle: la fórmula de Gauss paso a paso]
-El trozo de 300 m² del ejemplo tiene sus esquinas en (0, 0), (30, 0), (30, 5) y (0, 15), en metros. Cada lado aporta un término:
+:::details[Más detalle: cómo se mide la superficie de cada trozo]
+La parcela y cada trozo de píxel dentro de ella son polígonos: se definen por sus esquinas. Su superficie se calcula con la **fórmula del área de Gauss** (o del cordón de zapato):
 
 ```
+A = ½ · | Σ (xᵢ · yᵢ₊₁ − xᵢ₊₁ · yᵢ) |
+```
+
+Se recorren las esquinas en orden; cada lado forma un triángulo con el origen (0, 0), que suma si el lado avanza en un sentido y resta si vuelve en el otro. Lo de fuera se suma y se resta, así que se anula: solo queda la superficie de adentro. Por eso sirve para cualquier forma, como un píxel cortado.
+
+El trozo de 300 m² del ejemplo tiene sus esquinas en (0, 0), (30, 0), (30, 5) y (0, 15), en metros:
+
+![Un píxel con pérdida de 900 m² cortado por el borde de la parcela: el trozo de adentro, de 300 m², con las coordenadas de sus esquinas](/images/documentation/loss_pixel_partial.svg)
+
+Cada lado aporta un término:
+
+```
 lado                xᵢ · yᵢ₊₁ − xᵢ₊₁ · yᵢ
 (0, 0)  → (30, 0)    0 · 0  − 30 · 0  =   0
 (30, 0) → (30, 5)   30 · 5  − 30 · 0  = 150
@@ -68,7 +69,11 @@
 A = ½ · 600 = 300 m²
 ```
 
-Los dos lados que pasan por el origen no forman triángulo y suman 0. Los otros dos dan los triángulos del dibujo: ½ · 150 = 75 m² y ½ · 450 = 225 m². La superficie de la parcela se calcula igual, un contorno cerrado a la vez: la fórmula da la superficie del borde exterior de cada parte y la de cada hueco, los huecos se restan de su parte y las partes se suman. Una parcela de 10 ha con un hueco de 1 ha mide 9 ha.
+Los dos lados que pasan por el origen no forman triángulo y suman 0. Los otros dos dan los triángulos del dibujo: ½ · 150 = 75 m² y ½ · 450 = 225 m².
+
+![El trozo de 300 m² dividido en los triángulos que forman sus lados con el origen: 75 m² y 225 m²](/images/documentation/gauss_area_formula.svg)
+
+La superficie de la parcela se calcula igual, un contorno cerrado a la vez: la fórmula da la superficie del borde exterior de cada parte y la de cada hueco, los huecos se restan de su parte y las partes se suman. Una parcela de 10 ha con un hueco de 1 ha mide 9 ha.
 :::
 
 :::details[Más detalle: el límite del método]
--- es/categories.md
+++ es/categories.md
@@ -8,8 +8,13 @@
 
 Cada categoría tiene nombre, ícono, color, umbral y los textos de sus dos resultados, y marca una de dos cosas:
 
-- **Lo que se debe evitar** (pérdida de bosque, áreas protegidas): la observación es el porcentaje de la parcela que coincide con la capa.
-- **Lo permitido** (frontera agrícola): la observación es lo que queda fuera, pero siempre se muestra la parte dentro.
+| La categoría marca… | Lo que se debe evitar | Lo permitido |
+| --- | --- | --- |
+| Ejemplos | Pérdida de bosque, áreas protegidas | Frontera agrícola |
+| Qué es una observación | La parte de la parcela dentro de la capa | La parte de la parcela fuera de la capa |
+| Qué porcentaje se muestra | La parte dentro | La parte dentro |
+
+Por ejemplo, una parcela tiene un 80% dentro de la frontera agrícola. Monbo muestra ese **80%**; la observación es el **20%** que queda fuera. Con un umbral de 0%, la parcela tiene observaciones.
 
 ### ¿Cuándo una parcela tiene observaciones?
 
--- es/limits.md
+++ es/limits.md
@@ -7,7 +7,9 @@
 :::
 
 :::details[Más detalle: qué prueba el reporte para la EUDR]
-Reglamento (UE) 2023/1115 ([texto consolidado](https://eur-lex.europa.eu/eli/reg/2023/1115/2026-09-18)). El operador presenta la declaración de diligencia debida y responde por ella: el reporte es información que puede usar en ese trabajo.
+Artículos revisados contra el [texto consolidado](https://eur-lex.europa.eu/eli/reg/2023/1115/2026-09-18) del Reglamento (UE) 2023/1115 vigente al 18 de septiembre de 2026.
+
+El operador presenta la declaración de diligencia debida y responde por ella: el reporte es información que puede usar en ese trabajo.
 
 **Entrega**
 
````
