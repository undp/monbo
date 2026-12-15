## ADDED Requirements

### Requirement: The farm sheet shows the farm's country alert

An analysis SHALL record the country alerts that its validation returned for the farms it analysed. On a farm's sheet of the report, "País / Región" SHALL add, below its value, the farm's alert followed by the approximate-border caveat: "Fuera del país declarado (PE). Límite aproximado (Natural Earth 1:50m).", "Fuera del país declarado (ningún país). Límite aproximado (Natural Earth 1:50m)." or "Cruza la frontera (CO, EC). Límite aproximado (Natural Earth 1:50m).", and in English "Outside the declared country (PE). Approximate border (Natural Earth 1:50m)." and its counterparts. A farm without an alert SHALL show no such line. The full report, the per-farm reports and the large report's preview SHALL show the same alerts.

#### Scenario: A farm outside its declared country

- **WHEN** the analysis's validation had an `outside_declared_country` alert with `detectedCountry` `PE` for F09, in Spanish
- **THEN** F09's sheet shows, under "País / Región", "Fuera del país declarado (PE). Límite aproximado (Natural Earth 1:50m)."

#### Scenario: A farm across a border

- **WHEN** the analysis's validation had a `crosses_border` alert for F08 declared `CO` with `otherCountries` `["EC"]`, in English
- **THEN** F08's sheet shows "Crosses the border (CO, EC). Approximate border (Natural Earth 1:50m)."

#### Scenario: A farm without an alert

- **WHEN** a farm had no country alert
- **THEN** its sheet shows only its country and region

#### Scenario: A direct entry

- **WHEN** farms are analysed without stage 1 and the validation made for the analysis returns an alert for one of them
- **THEN** that farm's sheet shows the alert

#### Scenario: Per-farm reports

- **WHEN** the report is downloaded as one PDF per farm
- **THEN** each farm's PDF shows the same alert as its sheet in the full report
