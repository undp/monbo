## MODIFIED Requirements

### Requirement: Scope and limits per layer

The report SHALL include, for every selected layer, a page with its category, its attributes (coverage, source, resolution, coverage period, content date, update frequency, dataset version, dataset release date, references) and its considerations, in the report's language. The dataset version and release date SHALL come from the layer's `datasetVersion` and `datasetReleaseDate`; a `null` value SHALL read "No informada por la fuente" / "Not reported by the source", never "N/D". The page SHALL NOT print the layer's `publishDate`. A layer SHALL have its page even when every result for it is `null`.

#### Scenario: Layer with no results

- **WHEN** every farm's result for a selected layer is `null`
- **THEN** the report still includes that layer's scope and limits page

#### Scenario: GFW with a version and no release date

- **WHEN** the report includes GFW with `datasetVersion` "GFC-2023-v1.11" and `datasetReleaseDate` `null`
- **THEN** its scope page shows "Versión del dataset: GFC-2023-v1.11" and "Fecha de publicación del dataset: No informada por la fuente", and no "Fecha de publicación: N/D"

#### Scenario: Release date known

- **WHEN** a layer's `datasetReleaseDate` is "2024-04-15" and the report is in Spanish
- **THEN** its scope page shows "Fecha de publicación del dataset: 15 de abril de 2024"

#### Scenario: Coverage period on the scope page

- **WHEN** the report includes GFW with `periodStart` "2021-01-01" and `periodEnd` "2023-12-31", in Spanish
- **THEN** its scope page shows the row "Período de cobertura" with "2021–2023", between "Resolución" and the content date
