## MODIFIED Requirements

### Requirement: The categories section explains how a layer's result is read

The categories section SHALL explain, in plain language:

- each country groups its layers into categories, and each category has a name, an icon, a color, a polarity, a threshold and the texts of its two results;
- **polarity "what to avoid"** (deforestation, protected areas): coinciding with the layer is a finding, so the finding is the percentage;
- **polarity "what is allowed"** (agricultural frontier): falling outside the layer is a finding, so the finding is 100% minus the percentage;
- a farm is **with findings** when its finding is above its category's threshold, and **without findings** otherwise; a category without its own threshold uses the deployment's deforestation threshold;
- a farm with no percentage on a layer is **no data** on it, never without findings by itself; a category takes its result from the layers that have one: with findings if any flags the farm, otherwise without findings if at least one layer has a result, and **no data** only when none does;
- a result is a technical finding about what the layers detected in their period; concluding that a farm's risk is negligible belongs to the operator, not to Monbo;
- each country's categories, with their thresholds, are in the layers by country section, linked from here.

When it gives an example of a category's result text, it SHALL use the built-in deforestation labels, "Sin pérdida detectada" and "Requiere verificación" ("No loss detected" and "Requires verification" in English), and SHALL NOT call a result "libre de deforestación", "deforestation-free" or "con deforestación".

Its "More detail" SHALL work out one farm with a 30% percentage under each polarity with a 0% threshold.

#### Scenario: Both polarities

- **WHEN** a user reads the categories section
- **THEN** it explains that coinciding is the finding for "what to avoid" and falling outside is the finding for "what is allowed"

#### Scenario: Worked example

- **WHEN** a user opens the categories section's "More detail"
- **THEN** a farm with 30% coinciding is with findings under "what to avoid" (finding 30%) and under "what is allowed" (finding 70%), both with a 0% threshold

#### Scenario: Default threshold

- **WHEN** `deforestationThresholdPercentage` is 2 and a user reads the categories section
- **THEN** it states that a category without its own threshold uses 2%

#### Scenario: The operator concludes

- **WHEN** a user reads the categories section in Spanish or English
- **THEN** it states that the result is a technical finding and that the risk conclusion belongs to the operator, and it contains neither "libre de deforestación" nor "deforestation-free"
