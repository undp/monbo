## ADDED Requirements

### Requirement: The farm sheet shows the farm's verdict

Each farm sheet SHALL show, above its results by category, a "Veredicto de la parcela" / "Plot verdict" card with the farm's verdict (see `result-classification`) as a result chip and one sentence:

- `ok`: "Sin pérdida detectada en <layers>, <period>." / "No loss detected in <layers>, <period>.", where `<layers>` lists the short labels of the layers the verdict read and `<period>` is the years of their coverage (`periodStart`–`periodEnd`); when the layers' periods differ, each layer carries its own period and the sentence has no common one; a layer with no coverage period prints "período no informado" / "period not reported", never a year;
- `flagged`: "Requiere verificación", with the layers that are above the threshold;
- `unknown`: "Sin dato", with the layers that could not be computed.

A farm with no verdict SHALL have no verdict card. The sheet SHALL keep its category cards and its "x de n categorías sin observaciones" line.

#### Scenario: No loss in two layers

- **WHEN** a farm's results for GFW and TMF are `0` and `0`, with threshold 0, and both layers cover 2021-01-01 to 2023-12-31
- **THEN** its sheet's verdict reads "SIN PÉRDIDA DETECTADA" and "Sin pérdida detectada en GFW, TMF, 2021–2023."

#### Scenario: Layers disagree

- **WHEN** a farm's results for GFW and TMF are `0.591` and `0.373`, with threshold 0
- **THEN** its sheet's verdict reads "REQUIERE VERIFICACIÓN" and names GFW and TMF

#### Scenario: Missing data

- **WHEN** a farm's result for GFW is `null` and for TMF is `0`
- **THEN** its sheet's verdict reads "SIN DATO" and names GFW

#### Scenario: Different periods

- **WHEN** GFW covers 2021–2023 and TMF 2021–2024, and both results are `0`
- **THEN** the sentence reads "Sin pérdida detectada en GFW 2021–2023, TMF 2021–2024."

#### Scenario: Period not reported

- **WHEN** a layer the verdict reads has no `periodEnd`
- **THEN** the sentence shows "período no informado" for it and no invented year

#### Scenario: English

- **WHEN** the report is generated in English for a farm with no loss
- **THEN** its verdict reads "NO LOSS DETECTED" and "No loss detected in GFW, TMF, 2021–2023."

### Requirement: The report leaves the risk conclusion to the operator

The methodology page SHALL include a fixed paragraph, in every report and whatever its results, stating that the report gives a technical finding about what the layers detected in their period, that it does not conclude that a farm's risk is negligible, and that this conclusion belongs to the operator in their due diligence. It SHALL also state how the farm's verdict is computed: "Requiere verificación" when any layer of a temporal category is above the threshold, even when the layers disagree; "Sin dato" when none is above it and one could not be computed; "Sin pérdida detectada" only when every layer was computed and none is above it.

#### Scenario: Operator paragraph

- **WHEN** a report is generated, in Spanish or English, for farms that are all without loss
- **THEN** its methodology page contains the operator paragraph and the verdict rule
