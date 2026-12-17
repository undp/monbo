## REMOVED Requirements

### Requirement: The farm sheet shows the farm's verdict

**Reason**: The verdict applied the same rule as each category card (`classifyFarmInCategory`) to
the layers of temporal categories; the only built-in temporal category is Deforestación, whose
labels are the verdict's, so the card repeated the Deforestación card. The user asked to remove it.

**Migration**: Read the Deforestación category card (or any temporal category's card). The operator
paragraph moves to the methodology; a not-assessable reading moves to the category chip (see "The
report marks a farm smaller than a pixel as not assessable").

## MODIFIED Requirements

### Requirement: The report leaves the risk conclusion to the operator

The methodology page SHALL include, in its "Hallazgo y umbral" / "Finding and threshold" section, a fixed paragraph, in every report and whatever its results, stating that the report gives a technical finding about what the layers detected in their period, that it does not conclude that a farm's risk is negligible, and that this conclusion belongs to the operator in their due diligence. The report SHALL NOT have a "Veredicto de la parcela" / "Plot verdict" section or card.

#### Scenario: Operator paragraph

- **WHEN** a report is generated, in Spanish or English, for farms that are all without loss
- **THEN** its methodology page contains the operator paragraph, and no page reads "Veredicto de la parcela" / "Plot verdict"

### Requirement: The report marks a farm smaller than a pixel as not assessable

The report SHALL classify each farm's result for a layer with the farm's area and the layer's pixel size (see `result-classification`, "A farm smaller than one pixel is not assessable"). For a not-assessable layer, the farm sheet and the layer's map page SHALL show the chip "No evaluable a N m" / "Not assessable at N m" with the colours of a result without data, and no finding; the farm sheet SHALL add under that layer a note suggesting verification with higher-resolution imagery, and SHALL write the pixel size in the chip and in the note with the same number format.

A category card on the farm sheet SHALL read "No evaluable" / "Not assessable" as its chip, with the colours of a result without data, when none of its layers is flagged and every one of its layers without data is not assessable; otherwise it keeps "Sin dato" for a category without data.

The farm sheet SHALL print a farm's area in m² up to 5 000 m² and in hectares above, so a 40 m² farm never reads "0,00 ha". The methodology page SHALL explain in one paragraph when a farm is not assessable and that it counts as missing data, never as without loss.

#### Scenario: F07

- **WHEN** a 40 m² farm has results of `0` on GFW and TMF (30 m, temporal, both of Deforestación), with threshold 0
- **THEN** its sheet shows "NO EVALUABLE A 30 M" for both layers, each with its verification note, its area as "40 m²", the Deforestación card's chip reads "NO EVALUABLE", and nothing on the sheet reads "Sin pérdida detectada"

#### Scenario: A finer layer next to a coarse one

- **WHEN** a 400 m² farm has `0` on GFW (30 m) and `0` on a 10 m layer of the same category
- **THEN** GFW reads "No evaluable a 30 m", the 10 m layer reads its category's `ok` label, and the category's chip reads "No evaluable"

#### Scenario: Flagged and not assessable

- **WHEN** a 400 m² farm has `0` on GFW (30 m) and `0.2` on a 10 m layer of the same category, with threshold 0
- **THEN** the category's chip reads "REQUIERE VERIFICACIÓN" and GFW's row still reads "No evaluable a 30 m"

#### Scenario: Missing data and not assessable

- **WHEN** a 40 m² farm has `null` on TMF and `0` on GFW (30 m), both of Deforestación
- **THEN** the category's chip reads "SIN DATO", TMF reads "Sin dato" and GFW "No evaluable a 30 m"

#### Scenario: One pixel or more

- **WHEN** a 900 m² farm has `0` on GFW and TMF (30 m)
- **THEN** the category's chip reads "SIN PÉRDIDA DETECTADA" and no layer reads "No evaluable"

#### Scenario: English

- **WHEN** the F07 report is generated in English
- **THEN** its layers read "NOT ASSESSABLE AT 30 M" and its Deforestation card's chip "NOT ASSESSABLE"

#### Scenario: A pixel size with thousands

- **WHEN** a farm of 6,7 ha has `0` on a temporal layer whose pixel is 10 000 m, and the report is in Spanish
- **THEN** the layer's chip and its row note write the size the same way: "No evaluable a 10.000 m" and "(10.000 × 10.000 m)"
