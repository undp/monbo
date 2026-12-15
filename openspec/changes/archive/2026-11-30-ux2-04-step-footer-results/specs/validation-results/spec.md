## ADDED Requirements

### Requirement: The validation results page's footer counts the farms

The validation results page SHALL end with the flow's step footer. It SHALL count each farm once:
"listos" (valid or validated manually), "por revisar" (an overlap to review) and "con error" (a
geometry error). Its back link "Editar carga" SHALL open the stage 1 upload, and its button SHALL
read "Analizar N polígonos", N being the ready farms, or "Ir al análisis" when no farm is ready. The
button SHALL open the stage 2 layers page, with no dialog, and SHALL never be off.

#### Scenario: The footer's counts

- **WHEN** 10 farms were validated: 6 valid, 1 validated manually, 2 with only an overlap and 1
  with a geometry error and an overlap
- **THEN** the footer reads "7 listos", "2 por revisar" and "1 con error", and the button
  "Analizar 7 polígonos"

#### Scenario: No farm ready

- **WHEN** every farm has an overlap
- **THEN** the button reads "Ir al análisis" and opens `/territorial-analysis/layers`

#### Scenario: Back to the upload

- **WHEN** the user presses "Editar carga"
- **THEN** the browser goes to `/polygons-validation/upload-data`
