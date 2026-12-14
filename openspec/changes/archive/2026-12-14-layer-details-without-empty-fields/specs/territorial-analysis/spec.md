## ADDED Requirements

### Requirement: The layer details modal shows only what is known

The "Detalles de las capas" modal SHALL show, for the chosen layer, the same fields in the same
order and with the same rule as the report's scope page (report-generation, "The report shows only
what is known about a layer"): coverage, source, resolution from `pixelSize`, coverage period,
update frequency, dataset version, dataset release date (as a date in the UI language), references
and considerations, leaving out with its label every unknown one except the dataset version and
release date, which read "No informada por la fuente". It SHALL NOT show "N/D", a content date or a
free-text publication date. Its layer chips SHALL use the layer's full label ("Global Forest Watch
(GFW 2021–2023)").

#### Scenario: A layer without source, references or considerations

- **WHEN** the user opens the modal on a layer with coverage "Colombia", `pixelSize` 30 and no
  source, update frequency, period, references or considerations
- **THEN** it shows "Cobertura", "Resolución" (30 × 30 m), "Versión del dataset" and "Fecha de
  publicación del dataset" (both "No informada por la fuente"), and no "Fuente", "Referencias",
  "Consideraciones" or "N/D"

#### Scenario: GFW

- **WHEN** the user opens the modal on GFW with the period 2021-01-01 to 2023-12-31 and
  `datasetReleaseDate` "2024-04-15"
- **THEN** it shows "Período de cobertura" "2021–2023" and "Fecha de publicación del dataset" "15
  abr 2024"
