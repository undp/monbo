## ADDED Requirements

### Requirement: A farm's row shows its country alert

The web SHALL send each farm's declared `country` to `POST /polygons_validation/validate`. When the response has a country alert for a farm, the farm's row in the validation results SHALL show it under the farm's status, in the warning colour: "Fuera del país declarado (PE)" (with the detected code), "Fuera del país declarado (ningún país)" when no country was detected, or "Cruza la frontera (CO, EC)" (the declared country, then the others), and their English versions "Outside the declared country (PE)", "Outside the declared country (no country)" and "Crosses the border (CO, EC)". Hovering the alert SHALL show "Límite aproximado (Natural Earth 1:50m)" ("Approximate border (Natural Earth 1:50m)"). The alert SHALL NOT change the farm's status, tab, summary cards, filters, actions or whether it is analysed. Removing a farm from the results SHALL drop its alert.

#### Scenario: A farm in Peru declared in Colombia

- **WHEN** the validation returns an `outside_declared_country` alert with `detectedCountry` `PE` for farm F09, which is `VALID`
- **THEN** F09's row shows "Listo" and, under it, "Fuera del país declarado (PE)", and F09 stays in the "valid" tab

#### Scenario: A farm across a border

- **WHEN** the validation returns a `crosses_border` alert for F08 with `declaredCountry` `CO` and `otherCountries` `["EC"]`
- **THEN** F08's row shows "Cruza la frontera (CO, EC)"

#### Scenario: No country detected

- **WHEN** the alert's `detectedCountry` is `null`
- **THEN** the row shows "Fuera del país declarado (ningún país)"

#### Scenario: An alert next to an overlap

- **WHEN** a farm has an overlap and a country alert
- **THEN** its row shows the overlap status with its "Validar manualmente" action and, under it, the country alert

#### Scenario: The country is sent

- **WHEN** farms declared in `CO` are validated
- **THEN** each item of the request carries `country` `CO`

#### Scenario: A removed farm

- **WHEN** a farm with a country alert is removed from the results
- **THEN** the results no longer hold its alert
