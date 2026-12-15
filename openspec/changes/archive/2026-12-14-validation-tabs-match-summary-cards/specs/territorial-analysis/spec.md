## MODIFIED Requirements

### Requirement: Left-out polygons can be validated from the subset banner

While the layers page's subset is "Solo los válidos" and it leaves out at least one polygon, the
banner that names them SHALL offer "Validarlos ahora" ("Validarlo ahora" for one), a link to the stage
1 results without a tab in the URL (`/polygons-validation`, in the UI's language), so the results
open on their default tab: "Superpuestos" when a polygon overlaps, else "Con error de geometría".
Without polygons left out, or with "Todos", the link SHALL NOT show.

#### Scenario: Three polygons left out

- **WHEN** the subset is "Solo los válidos" and F05, F06 and F10 didn't pass the validation, F05
  because it overlaps F06
- **THEN** the banner reads "F05, F06, F10 quedan fuera porque no pasaron la validación." with
  "Validarlos ahora", which opens `/polygons-validation` on the "Superpuestos" tab

#### Scenario: Every polygon chosen

- **WHEN** the user chooses "Todos"
- **THEN** the banner shows no "Validarlos ahora"
