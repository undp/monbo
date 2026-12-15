## MODIFIED Requirements

### Requirement: Flow header on every stage page

Every stage page SHALL show, below the application header, a flow header with a forest
background that holds:
- the note "Gratis · tus polígonos no se guardan en nuestros servidores", in a solid colour;
- the stage stepper.

The flow header SHALL NOT name the country nor offer to change it: the application header's
country selector does both. The background image SHALL be served by the web app itself, without
requests to third parties. The header's and the stepper's titles SHALL use the application's
heading font when it is defined (`--font-heading`) and the body font otherwise.

#### Scenario: Header on the validation page

- **WHEN** the selected country is CO, the language is Spanish and the user opens
  `/polygons-validation/upload-data`
- **THEN** the flow header shows the free-use note and the stepper, and neither "Análisis en
  Colombia" nor "Cambiar país"

#### Scenario: Changing the country

- **WHEN** the user wants another country while on a stage page
- **THEN** the application header's country selector offers it, with the usual confirmation
