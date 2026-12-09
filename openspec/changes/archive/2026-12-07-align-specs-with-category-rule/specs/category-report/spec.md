## MODIFIED Requirements

### Requirement: The report marks a farm smaller than a pixel as not assessable

The report SHALL classify each farm's result for a layer with the farm's area and the layer's pixel size (see `result-classification`, "A farm smaller than one pixel is not assessable"). For a not-assessable layer, the farm sheet and the layer's map page SHALL show the chip "No evaluable a N m" / "Not assessable at N m" with the colours of a result without data, and no finding; the farm sheet SHALL add under that layer a note suggesting verification with higher-resolution imagery, and SHALL write the pixel size in the chip and in the note with the same number format.

A category card on the farm sheet SHALL read "No evaluable" / "Not assessable" as its chip, with the colours of a result without data, only when none of its layers has a result and every one of them is not assessable; when one of its layers is `ok` and none is flagged, it reads the category's `ok` label, and otherwise it keeps "Sin dato" for a category without data. A not-assessable layer's own row still reads "No evaluable a N m".

The farm sheet SHALL print a farm's area in m² up to 5 000 m² and in hectares above, so a 40 m² farm never reads "0,00 ha". The methodology page SHALL explain in one paragraph when a farm is not assessable and that it counts as missing data, never as without loss.

#### Scenario: F07

- **WHEN** a 40 m² farm has results of `0` on GFW and TMF (30 m, temporal, both of Deforestación), with threshold 0
- **THEN** its sheet shows "NO EVALUABLE A 30 M" for both layers, each with its verification note, its area as "40 m²", the Deforestación card's chip reads "NO EVALUABLE", and nothing on the sheet reads "Sin pérdida detectada"

#### Scenario: A finer layer next to a coarse one

- **WHEN** a 400 m² farm has `0` on GFW (30 m) and `0` on a 10 m layer of the same category
- **THEN** GFW reads "No evaluable a 30 m", the 10 m layer reads its category's `ok` label, and the category's chip reads its `ok` label, such as "SIN PÉRDIDA DETECTADA"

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

### Requirement: Generic methodology page

The report SHALL include one methodology page that explains, without naming deforestation as the only analysis: the formula (share of the polygon's area that coincides with the layer), what the finding is for an `avoid` and a `required` category, that a result has findings when the finding is above the category's threshold, that "No data" means the result of a layer could not be computed, and how a category takes its result from its layers: a layer with no data never counts as without findings by itself, but a category without findings counts as without findings when at least one of its layers has a result, and stays "No data" only when none does. It SHALL list each category of the selected layers with its description, polarity reading, threshold and both result labels, and each selected layer with its category, source, period and resolution (its coverage is on its scope and limits page).

#### Scenario: Required category explained

- **WHEN** the report includes an agricultural-frontier category
- **THEN** the methodology page says that for it the finding is the share of the polygon outside the layer, and shows its threshold and its two labels

#### Scenario: The category rule is stated

- **WHEN** a user reads the methodology page in Spanish or English
- **THEN** it states that a category without findings is without findings when at least one of its layers has a result, and "No data" only when none does
