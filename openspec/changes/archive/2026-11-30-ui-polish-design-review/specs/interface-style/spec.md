## MODIFIED Requirements

### Requirement: Icon-only controls are named

Every control that shows only an icon SHALL have an accessible name in the user's language. The
download of the validation results and of the analysis results SHALL be an outlined button that
shows only the download icon, named "Descargar" ("Download" in English), with that name in a
tooltip, and SHALL open the list of formats. The report page's "Descargar" SHALL keep its text.

#### Scenario: Downloading the results

- **WHEN** the user looks for the download on the validation or analysis results
- **THEN** an outlined button shows only the download icon, a screen reader announces it as
  "Descargar", hovering it shows "Descargar", and pressing it opens the list of formats

#### Scenario: The report's download

- **WHEN** the user is on the report page
- **THEN** its download button reads "Descargar" in its text

#### Scenario: The detail map's controls

- **WHEN** a screen reader reaches the controls of a farm's detail map
- **THEN** they are announced as "Centrar el mapa", "Acercar" and "Alejar"
