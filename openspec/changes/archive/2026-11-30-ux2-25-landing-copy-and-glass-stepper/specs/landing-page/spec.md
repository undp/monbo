## MODIFIED Requirements

### Requirement: Hero stresses free access

The hero SHALL show, under the header, three badges: "Gratis y de libre acceso" (highlighted), "Sin registro" and "No guardamos tus datos". It SHALL show the eyebrow "Monbo · Producción sostenible", the title "Revisa tu producción en 3 pasos." and a lead sentence that ends, on the same line when the width allows it, with a "Cómo funciona ↗" link to the methodology page (`/documentation`). The hero background SHALL combine a dark navy-to-forest gradient with an aerial image of forest, a river and farm plots bundled with the app. The image is decorative: it SHALL have no accessible name. The page SHALL NOT mention "mapas disponibles".

#### Scenario: Badges and title

- **WHEN** the start page renders in Spanish
- **THEN** the hero shows the three badges and the title "Revisa tu producción en 3 pasos."

#### Scenario: How it works

- **WHEN** the user clicks "Cómo funciona ↗"
- **THEN** the browser navigates to the methodology page in the current language
