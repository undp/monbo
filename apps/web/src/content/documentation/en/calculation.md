## How we calculate

:::summary
- Each farm is crossed with each layer. The result is **what percentage of its area coincides with the layer**.
- A pixel the farm only partly covers counts only by that part.
- The layer's category says whether that percentage is a finding (see [Layer categories](#categories)).
:::

### What is a layer?

A grid of **pixels**, for example of 30 × 30 m, in which each pixel marks or doesn't mark what the layer represents: forest loss, a protected area or the agricultural frontier. Each country's layers, with their sources, dates and resolution, are in [Layers by country](#layers).

### How is the percentage calculated?

```
% = area of the farm that coincides with the layer ÷ total area of the farm × 100
```

If the farm's boundary cuts a pixel, **only the part inside counts**.

For example, on a deforestation layer with 30 × 30 m pixels (900 m² each), a 1 ha farm (10,000 m²) fully covers 2 pixels with loss, and its boundary leaves 300 m² of a third one inside:

![A 1 ha farm on the layer's pixels: it fully covers two 900 m² pixels with loss and, of a third one cut by its boundary, 300 m² lie inside](/images/documentation/farm_percentage_example.svg)

```
900 + 900 + 300 = 2,100 m² with loss
2,100 of 10,000 m² = 21%
```

In a category such as Deforestation, a farm above its category's threshold is shown as **"Requires verification"** on that layer; at the threshold or less, as **"No loss detected"**. Each category's threshold is in [Layers by country](#layers); a category without its own uses the general one, {{deforestationThreshold}}.

### Why does N/A appear?

A farm gets **no data (N/A)**, instead of 0%, when it can't be measured:

- its area is 0;
- it lies entirely outside the area the layer covers;
- the layer couldn't be read at that moment.

On the analysis map it is listed in its own tab, **No data**, with N/A, and the counter of farms without findings leaves it out. It is not a result without findings: it couldn't be measured.

:::details[More detail: a farm smaller than one pixel]
A farm smaller than one pixel (under 900 m² with 30 m pixels) is **Not assessable**: it counts as no data and should be verified with higher-resolution imagery.
:::

:::details[More detail: how the area of each piece is measured]
The farm and each piece of a pixel inside it are polygons: they are given by their corners. Their area is calculated with **Gauss's area formula** (or shoelace formula):

```
A = ½ · | Σ (xᵢ · yᵢ₊₁ − xᵢ₊₁ · yᵢ) |
```

The corners are taken in order. Each edge forms a triangle with the origin (0, 0), which adds when the edge goes one way and subtracts when it comes back the other way. What lies outside is added and subtracted, so it cancels out: only the area inside remains. That is why it works for any shape, like the irregular piece of a cut pixel.

The 300 m² piece of the example has its corners at (0, 0), (30, 0), (30, 5) and (0, 15), in metres:

![A 900 m² pixel with loss cut by the farm's boundary: the 300 m² piece inside, with its corners' coordinates](/images/documentation/loss_pixel_partial.svg)

Each edge adds one term:

```
edge                xᵢ · yᵢ₊₁ − xᵢ₊₁ · yᵢ
(0, 0)  → (30, 0)    0 · 0  − 30 · 0  =   0
(30, 0) → (30, 5)   30 · 5  − 30 · 0  = 150
(30, 5) → (0, 15)   30 · 15 −  0 · 5  = 450
(0, 15) → (0, 0)     0 · 0  −  0 · 15 =   0
                                  sum = 600

A = ½ · 600 = 300 m²
```

The two edges through the origin form no triangle and add 0. The other two give the triangles in the drawing: ½ · 150 = 75 m² and ½ · 450 = 225 m².

![The 300 m² piece split into the triangles its edges form with the origin: 75 m² and 225 m²](/images/documentation/gauss_area_formula.svg)

The farm's area is calculated the same way, one closed outline at a time: the formula gives the area of each part's outer boundary and of each hole, the holes are subtracted from their part and the parts are added up. A 10 ha farm with a 1 ha hole measures 9 ha.
:::

:::details[More detail: the limit of the method]
The precision stops at the pixel. If a layer marks a pixel, the whole pixel counts as marked: the calculation splits each pixel exactly between the farm and its surroundings, but it can't know where in the pixel, for example, the forest loss is. That precision depends on each layer's resolution, not on the calculation.

Each layer also has its own definitions and dates, so the same farm can have different percentages on different layers. Each layer's scope is in [Scope and limits](#limits).
:::

:::details[More detail: how the percentages are written]
The report and the tables round each percentage and, in some cases, write it with a sign instead of the figure. Under what to avoid, each text says whether the farm counts as having findings on that layer:

- **< X%**, where X is the category's threshold: the finding is at the threshold or below it. The farm counts as without findings on that layer and the exact figure is not shown.
- **> X%**: the finding is above the threshold but rounds to it. It counts as a finding.
- **< 0.1%**: the category's threshold is 0 and the finding is above 0 but rounds to 0. It counts as a finding.
- **> 99.9%**: the finding is below 100% but rounds to 100%.
- **0%**: nothing of the farm is a finding.

Under what is allowed, the part inside the layer is always shown: **100%** if the farm is entirely inside and **> 99.9%** if it is just short of it. If X is 100% minus the threshold, **> X%** means it is barely above that minimum and **< X%** that it falls just short of it: it counts as a farm with findings. **0%** and **< 0.1%** mean that nothing, or almost nothing, of the farm is inside.
:::

:::details[More detail: holes, several parts and the layer's coordinates]
- An invalid polygon, or one with holes, is not analysed, so it is not "no data": it is a geometry error (see [Polygon validation](#validation)). If it has several parts, what coincides in all of them is added up and divided by their total area. Each farm gets a single percentage per layer.
- A farm with no result doesn't affect the others' results.
- Both areas are measured on the layer itself, in its own coordinates, not with the hectares shown in the tables (see [Farm area](#area)). Some layers are in metres and others in degrees of latitude and longitude. In degrees, a degree of longitude covers less ground away from the equator, but at a farm's size that distortion affects both areas of the percentage equally, so it cancels out in the division. The ratio is the same as on the ground.
:::

[Technical detail of the calculation](https://github.com/undp/monbo/blob/dev/docs/deforestation_calculation.md)
