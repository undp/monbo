## ADDED Requirements

### Requirement: Left-out polygons can be validated from the subset banner

While the layers page's subset is "Solo los válidos" and it leaves out at least one polygon, the
banner that names them SHALL offer "Validarlos ahora" ("Validarlo ahora" for one), a link to the stage
1 results on their "Polígonos inconsistentes" tab (`/polygons-validation?status=inconsistent`, in the
UI's language). Without polygons left out, or with "Todos", the link SHALL NOT show.

#### Scenario: Three polygons left out

- **WHEN** the subset is "Solo los válidos" and F05, F06 and F10 didn't pass the validation
- **THEN** the banner reads "F05, F06, F10 quedan fuera porque no pasaron la validación." with
  "Validarlos ahora", which opens `/polygons-validation?status=inconsistent`

#### Scenario: Every polygon chosen

- **WHEN** the user chooses "Todos"
- **THEN** the banner shows no "Validarlos ahora"
