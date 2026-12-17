## MODIFIED Requirements

### Requirement: The report marks a farm smaller than a pixel as not assessable

The report SHALL classify each farm's result for a layer with the farm's area and the layer's pixel size (see `result-classification`, "A farm smaller than one pixel is not assessable"). For a not-assessable layer, the farm sheet and the layer's map page SHALL show the chip "No evaluable a N m" / "Not assessable at N m" with the colours of a result without data, and no finding; the farm sheet SHALL add under that layer a note suggesting verification with higher-resolution imagery.

The farm's verdict card SHALL:

- read "No evaluable" / "Not assessable" as its chip when no layer is flagged and every layer it reads that is without data is not assessable;
- name, whatever its class, the not-assessable layers grouped by pixel size ("No evaluable a 30 m en GFW, TMF.") and suggest verifying the farm with higher-resolution imagery;
- write the pixel size in its sentence, and in each layer's note, with the same number format as the layer's chip;
- keep naming, in its "Sin dato" sentence, only the layers that could not be computed.

The farm sheet SHALL print a farm's area in m² up to 5 000 m² and in hectares above, so a 40 m² farm never reads "0,00 ha". The methodology page SHALL explain in one paragraph when a farm is not assessable and that it counts as missing data, never as without loss.

#### Scenario: F07

- **WHEN** a 40 m² farm has results of `0` on GFW and TMF (30 m, temporal), with threshold 0
- **THEN** its sheet shows "NO EVALUABLE A 30 M" for both layers and its area as "40 m²", its verdict chip reads "NO EVALUABLE", its sentence reads "No evaluable a 30 m en GFW, TMF." with the suggestion to verify with higher-resolution imagery, and nothing on the sheet reads "Sin pérdida detectada"

#### Scenario: A finer layer next to a coarse one

- **WHEN** a 400 m² farm has `0` on GFW (30 m) and `0` on a 10 m temporal layer
- **THEN** GFW reads "No evaluable a 30 m", the 10 m layer reads its category's `ok` label, and the verdict chip reads "No evaluable"

#### Scenario: Flagged and not assessable

- **WHEN** a 400 m² farm has `0` on GFW (30 m) and `0.2` on a 10 m temporal layer, with threshold 0
- **THEN** the verdict reads "REQUIERE VERIFICACIÓN", names the 10 m layer, and also says "No evaluable a 30 m en GFW."

#### Scenario: Missing data and not assessable

- **WHEN** a 40 m² farm has `null` on TMF and `0` on GFW (30 m)
- **THEN** the verdict chip reads "SIN DATO", its "could not be computed" sentence names TMF only, and it also says "No evaluable a 30 m en GFW."

#### Scenario: One pixel or more

- **WHEN** a 900 m² farm has `0` on GFW and TMF (30 m)
- **THEN** its verdict reads "SIN PÉRDIDA DETECTADA" and no layer reads "No evaluable"

#### Scenario: English

- **WHEN** the F07 report is generated in English
- **THEN** its layers read "NOT ASSESSABLE AT 30 M" and its verdict chip "NOT ASSESSABLE"

#### Scenario: A pixel size with thousands

- **WHEN** a farm of 6,7 ha has `0` on a temporal layer whose pixel is 10 000 m, and the report is in Spanish
- **THEN** the layer's chip, its row note and the verdict sentence all write the size the same way: "No evaluable a 10.000 m", "(10.000 × 10.000 m)" and "No evaluable a 10.000 m en …"
