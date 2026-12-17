## Layer categories

:::summary
- Each country groups its layers into **categories**, such as Deforestation, Protected areas or Agricultural frontier.
- The category says what counts as a **finding**: coinciding with the layer or falling outside it.
- A farm has findings when it is above its category's **threshold**.
:::

Each category has a name, icon, color, threshold and the texts of its two results, and marks one of two things:

| The category marks… | What to avoid | What is allowed |
| --- | --- | --- |
| Examples | Forest loss, protected areas | Agricultural frontier |
| What a finding is | The part of the farm inside the layer | The part of the farm outside the layer |
| Which percentage is shown | The part inside | The part inside |

For example, 80% of a farm is inside the agricultural frontier. Monbo shows that **80%**; the finding is the **20%** that falls outside. With a threshold of 0%, the farm has findings.

### When does a farm have findings?

When its finding is above the category's threshold. Otherwise it is **without findings**, with the category's result text, such as "No loss detected". It is a technical finding about what the layers detected in their period: concluding that the risk is negligible belongs to the operator, not to Monbo. A category without its own threshold uses the general one, {{deforestationThreshold}}. A layer with **no data** (N/A) is not without findings on its own (see [How we calculate](#calculation)).

Each country's categories and thresholds are in [Layers by country](#layers).

:::details[More detail: the same farm in both kinds of category]
A farm coincides 30% with a layer, and the category's threshold is 0%:

```
what to avoid:     finding = 30%              → with findings
what is allowed:   finding = 100% − 30% = 70% → with findings
```

If the farm coincided 100%, it would have a 100% finding in the first and 0% in the second: it would be without findings only in the second.

Under what is allowed, the percentage shown is always the part inside the layer, with findings or without them, in the app, the report and the downloads: a farm entirely inside shows 100%, not 0%, and the one in the example, 30%.
:::

:::details[More detail: the layer's 0s and 1s]
Each layer is a raster: its pixels are **1** where the layer's subject is and **0** elsewhere. The raster doesn't say whether that is good or bad; the category does:

```
what to avoid:     finding = part of the farm on 1-pixels
what is allowed:   finding = part of the farm on 0-pixels
```

Nodata pixels, and the part of the farm outside the area the layer covers, count as 0: under what to avoid they never add to the finding, and under what is allowed they do. A farm entirely outside the layer is still no data (N/A).

With several layers in a category, the result comes from the layers that have data: with findings if any has them; otherwise without findings if at least one layer has none; no data only if no layer has a result.
:::
