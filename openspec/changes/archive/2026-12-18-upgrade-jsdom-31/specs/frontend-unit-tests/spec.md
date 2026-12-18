## ADDED Requirements

### Requirement: The keyboard focus ring's colour is covered

The web suite SHALL check the keyboard focus ring on a rendered control by its computed style, with CSS variables resolved: a 3 px solid ring in the site's blue (`rgb(13, 100, 160)`) by default, and in white (`rgb(255, 255, 255)`) when the control sits inside an element styled with `FOCUS_RING_ON_DARK`.

#### Scenario: Default ring

- **WHEN** a themed `Button` receives the keyboard focus
- **THEN** its computed `outline` is `3px solid rgb(13, 100, 160)`

#### Scenario: Ring on a dark surface

- **WHEN** a themed `Button` inside an element styled with `FOCUS_RING_ON_DARK` receives the keyboard focus
- **THEN** its computed `outline` is `3px solid rgb(255, 255, 255)`
