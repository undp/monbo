## Why

The December 2026 QA round found five points of the methodology page (`/documentation`) that a producer can't follow or that look wrong (findings 5, 6, 7, 9 and 10):

- **The percentage's example is hard to follow.** The formula `(2 × 900 + 300) / 10.000 × 100` (`apps/web/src/content/documentation/es/calculation.md:26`) makes the reader multiply, add and divide. The diagram shows one cut pixel with coordinates (`:23`), never the farm. Gauss's formula takes a whole body section (`:31-41`) and comes back in a "More detail" block (`:57`).
- **"What is allowed" reads backwards.** "La observación es lo que queda fuera, pero siempre se muestra la parte dentro" (`categories.md:12`) has no example outside a collapsed block.
- **The rules say "0% o menos"** (`apps/web/src/locales/es/methodology.json:25,29`) for a category with a 0% threshold. A share of an area can't be below 0.
- **The EUDR block doesn't say when its articles were checked** (`limits.md:10`). It links the consolidated text of 18 September 2026, but only the URL says so.
- **The same thing is called "polígono" and "parcela"** (`calculation.md:4,5,16,19,33`, `area.md:4,9`). "Parcela" has been the unit's name since #278.

## What Changes

- The percentage's explanation is rewritten: one formula in words, the 1 ha example as a sum (`900 + 900 + 300 = 2.100 m²`, `2.100 de 10.000 m² = 21%`), and a new diagram with the whole farm on the pixel grid, without coordinates.
- Gauss's formula, its two diagrams and the step-by-step computation live in one "More detail" block, "cómo se mide la superficie de cada trozo".
- The categories section compares "what to avoid" with "what is allowed" in a table, followed by an 80% example.
- With a 0% threshold, the rule of a result without findings reads "0%" instead of "0% o menos". Other thresholds don't change.
- The EUDR block opens with the date of the consolidated text its articles were checked against. A test keeps the date and the link together.
- The page says "parcela" for the unit. "Polígono" stays for the shape, and where the page quotes the app ("Validación de polígonos", "Agregar más polígonos").
- Both languages change together.

## Non-goals

- No calculation, threshold, classification or API change.
- Finding 8 (three sets of labels): the labels come from each country's `/admin`, and production already uses one set. Finding 11 (satellite image) is about the sample report only.
- Renaming "polígono" in the rest of the app ("Valida tus polígonos", the report, the admin). It is a separate decision of the user.
- The methodology page of the PDF report.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `methodology-documentation`: the percentage's formula, example and diagram; where Gauss's formula is explained; the comparison table; the rule at a 0% threshold; the EUDR review date; "parcela" and "polígono".

## Impact

- Web only: the page's Markdown, `methodology.json` in both languages, `CategoryBlock.tsx`, `DocumentationMarkdown.tsx` and one new SVG.
- One new dependency, `remark-gfm`, for Markdown tables.
- No API, contract, environment variable or infrastructure change.
