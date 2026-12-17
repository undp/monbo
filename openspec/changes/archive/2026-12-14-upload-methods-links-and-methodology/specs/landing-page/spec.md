## MODIFIED Requirements

### Requirement: Hero stresses free access

The hero SHALL show, under the header, three badges: "Gratis y de libre acceso" (highlighted), "Sin registro" and "No guardamos tus datos". It SHALL show the eyebrow "Monbo · Producción sostenible", the title "Revisa tu producción en 3 pasos." and a lead sentence that ends, on the same line when the width allows it, with a "Cómo funciona →" link to the methodology page (`/documentation`), which opens in the same tab. The hero background SHALL combine a dark navy-to-forest gradient with an aerial image of forest, a river and farm plots bundled with the app. The image is decorative: it SHALL have no accessible name. The page SHALL NOT mention "mapas disponibles".

#### Scenario: Badges and title

- **WHEN** the start page renders in Spanish
- **THEN** the hero shows the three badges and the title "Revisa tu producción en 3 pasos."

#### Scenario: How it works

- **WHEN** the user clicks "Cómo funciona →"
- **THEN** the browser navigates, in the same tab, to the methodology page in the current language

## ADDED Requirements

### Requirement: A link's arrow says where it opens

On the start page, a link that opens a page of the app in the same tab ("Cómo funciona", "Ver capas
por país") SHALL end in "→"; only a link that opens a new tab ("Ver ejemplo de reporte") SHALL end
in "↗", and it SHALL also tell assistive technology that it opens in a new tab. A download SHALL
keep "↓". The arrows SHALL be hidden from assistive technology.

#### Scenario: Card 2's link

- **WHEN** the start page renders in English
- **THEN** card 2's link reads "See layers by country →" and opens `/en/documentation#layers` in the
  same tab

#### Scenario: The sample report

- **WHEN** the start page renders
- **THEN** "Ver ejemplo de reporte ↗" is the only link with "↗", and it opens in a new tab
