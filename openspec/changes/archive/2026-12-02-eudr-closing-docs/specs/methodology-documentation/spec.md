## MODIFIED Requirements

### Requirement: The calculation section explains the percentage

The calculation section SHALL explain, for any layer:

- **The percentage:** the share of the polygon's area that coincides with the layer, written as a plain-text formula, `% del polígono = área que coincide con la capa / área total del polígono × 100`, with both areas measured on the layer rather than with the area shown in the app.
- **What a layer is:** a grid of pixels in which each pixel either marks the layer's subject (forest loss, a protected area, the agricultural frontier) or doesn't; its sources, dates and resolution are listed in the layers by country section, linked from here.
- **Partial pixels:** a pixel the polygon covers only in part counts by that part alone, with a diagram of a marked pixel cut by the polygon's edge.
- **How each area is measured:**
  - every piece of a marked pixel inside the polygon, and the polygon itself, is a polygon given by its corners;
  - its area is computed with Gauss's area formula (the shoelace formula), `A = ½ · | Σ (xᵢ · yᵢ₊₁ − xᵢ₊₁ · yᵢ) |`, in the layer's coordinates;
  - in the body: why the formula works (each edge forms a signed triangle with the origin, and the parts outside the polygon cancel out), with a diagram;
  - in "More detail": the 300 m² piece of the worked example, with corners (0, 0), (30, 0), (30, 5) and (0, 15), computed edge by edge.
- **A worked example:** a 1 ha farm on 30 m pixels of a deforestation layer, with two marked pixels inside it and a third on its edge, giving 21%.
- **How the percentage becomes a result:** it is read through the layer's category (see the categories section): a farm is flagged when its finding is above its category's threshold, which is the category's own or, when it has none, the deployment's deforestation threshold. The section SHALL NOT state any category's threshold as a number, since each country can set its own; it SHALL point to the layers by country section for them and give only the fallback value.
- **No result:** a farm gets no percentage when its area is 0, when it lies outside the layer, or when the layer can't be read; it is shown as "no data", never as a result without findings. A farm with an empty or invalid polygon, or with holes, is not "no data": it is left out of the analysis and the report lists it with its reason (see the validation section).
- **The limit of the method:** the precision stops at the layer's pixel, since a marked pixel counts as marked as a whole.

#### Scenario: Generic formula

- **WHEN** a user reads the calculation section
- **THEN** it states the percentage as the area that coincides with the layer divided by the polygon's total area, without naming deforestation in the formula

#### Scenario: Partial pixel

- **WHEN** a user reads the calculation section
- **THEN** it states that a marked pixel the farm only partly covers adds only the part inside the farm, and it includes the 1 ha example

#### Scenario: Gauss's formula

- **WHEN** a user reads the calculation section
- **THEN** it names Gauss's area formula as the way each area of the percentage is measured, writes the formula, and explains why it works

#### Scenario: Gauss's formula worked out

- **WHEN** a user opens the calculation section's "More detail" on Gauss's formula
- **THEN** it computes the area of the polygon (0, 0), (30, 0), (30, 5), (0, 15) edge by edge, giving ½ · 600 = 300 m², the piece of the third pixel in the 1 ha example

#### Scenario: Farm with no result

- **WHEN** a user reads the calculation section
- **THEN** it lists the cases in which a farm gets no percentage and states that such a farm is "no data", not a result without findings

#### Scenario: An invalid polygon is excluded, not "no data"

- **WHEN** a user reads why a farm has no percentage, in the calculation or the validation section
- **THEN** neither section says that a farm with an invalid geometry is shown as "no data" (N/D): both say it is left out of the analysis and listed in the report with its reason


## ADDED Requirements

### Requirement: The scope and limits section says what the report proves for the EUDR

The scope and limits section SHALL say, in its summary, that the report is technical evidence for an operator's EUDR due diligence and does not conclude a farm's risk. A "More detail" block, closed when the page opens, SHALL list, citing Regulation (EU) 2023/1115 by article:

- what the report gives: what each layer detected inside each farm in the layer's coverage period, compared with the declared production period; geolocation checks that follow the rules of the EU information system (TRACES), with points of up to 4 ha; whether each farm lies in its declared country; and the analysis ID, the Monbo version and each dataset's version, so the result can be traced and verified;
- what it does not give: the conclusion that the risk is negligible, which belongs to the operator; the legality of the production; a forest definition matching the regulation's, since the global layers measure tree-cover loss; protected areas or indigenous territories; and the due diligence statement itself.

Every article the section cites SHALL be checked against the consolidated text of the regulation linked from the section.

#### Scenario: Summary

- **WHEN** a user reads the scope and limits section in Spanish or English with every detail closed
- **THEN** it says the report is evidence for the operator's due diligence and does not conclude the risk

#### Scenario: What the report does and does not give

- **WHEN** the user opens the section's "More detail" block
- **THEN** it lists what the report gives and what it does not, each item with its article of Regulation (EU) 2023/1115, and links the regulation's text

#### Scenario: Word limit

- **WHEN** the section is added
- **THEN** the Spanish documentation still has at most 1,400 words with every detail closed
