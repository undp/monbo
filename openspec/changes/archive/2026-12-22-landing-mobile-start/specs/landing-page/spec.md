## MODIFIED Requirements

### Requirement: Fits a 1366×768 screen and adapts to phones

At a 1366×768 viewport the hero, the three step cards and the start button SHALL be fully visible without scrolling. On a taller screen the page SHALL fill its height: the hero SHALL grow into the spare height with its content centered, so that no blank band is left under the trust row. Below 900 px wide the start bar SHALL be shown right after the hero, before the step cards, and SHALL wrap so that no content overflows horizontally. From 600 px to 900 px the step cards SHALL sit in three columns with the arrows between them; below 600 px they SHALL stack in one column. The layout SHALL be decided by CSS alone. The entrance animation SHALL be skipped when the user prefers reduced motion.

#### Scenario: Laptop screen

- **WHEN** the start page is opened at a 1366×768 viewport
- **THEN** the three step cards and the start button are visible without scrolling

#### Scenario: Tall screen

- **WHEN** the start page is opened at a 1920×1080 viewport
- **THEN** the hero is taller than at 1366×768, the trust row ends near the bottom of the screen, and no blank band is left under it

#### Scenario: Phone

- **WHEN** the start page is opened at a 375×812 viewport
- **THEN** the start bar comes right after the hero and its "Empezar" button starts within the first 1000 px of the page, the step cards are stacked after it, and the page has no horizontal scroll

#### Scenario: Tablet

- **WHEN** the start page is opened at a 768×1024 viewport
- **THEN** "Empezar" is visible without scrolling, and the three step cards sit side by side after the start bar

## ADDED Requirements

### Requirement: The start page's text links are easy to tap

The start page's text links ("Cómo funciona", each step card's link and "¿Tu país no está?
Escríbenos") SHALL have a target at least 24 px tall, with their text size unchanged.

#### Scenario: Phone

- **WHEN** the start page is opened at 375 px
- **THEN** each of those links measures at least 24 px tall
