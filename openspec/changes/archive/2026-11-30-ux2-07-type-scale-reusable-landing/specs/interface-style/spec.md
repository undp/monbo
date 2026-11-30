## ADDED Requirements

### Requirement: The start page keeps its fit on the type scale

The start page and the shared components SHALL use only the six sizes of the type scale. The start
page's headline SHALL be 42 px from the `md` breakpoint up and 28 px below it. Its lead paragraph
and its step cards' titles SHALL be 16 px, so the hero, the three step cards and the
"Empezar en {país}" button still fit a 1366×768 viewport without scrolling. On a roomy screen
(at least 1440×860) the lead SHALL be 20 px and the headline SHALL stay at 42 px.

#### Scenario: Laptop screen

- **WHEN** the start page is opened at a 1366×768 viewport
- **THEN** the headline is 42 px, the lead 16 px, and the three step cards and the
  "Empezar en …" button are visible without scrolling

#### Scenario: Phone

- **WHEN** the start page is opened at a 390×844 viewport
- **THEN** the headline is 28 px

#### Scenario: A chip of a layer category

- **WHEN** the methodology page shows a category chip
- **THEN** its text is 12 px
