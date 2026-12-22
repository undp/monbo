## MODIFIED Requirements

### Requirement: Feedback and waits share the v2 look

The web's notices (snackbars), its loading screen and its progress dialogs SHALL use the stage pages' look: white cards with the stage pages' hairline and shadow, ink texts, and the flow's colors for their accents. A notice SHALL show its type (success, information, warning, error) through its icon and edge color, not through a filled background. The loading screen SHALL fit under the flow header without making the page scroll in a viewport of 1366×768.

#### Scenario: A notice after the validation

- **WHEN** the validation finishes with every polygon ready and the page says "Validación lista: …"
- **THEN** the notice is a white card with a green check and a green left edge

#### Scenario: Waiting for the validation

- **WHEN** the user sends the farms to validate and the API takes a while
- **THEN** a white card with a blue spinner and "Cargando los datos" shows under the flow header, as wide as the page's body
