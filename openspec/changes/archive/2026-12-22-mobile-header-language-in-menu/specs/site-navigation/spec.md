## MODIFIED Requirements

### Requirement: Navigation on narrow screens

Below 900 px wide the header SHALL move the "Inicio", "Análisis" and "Metodología" links into a menu button, and keep the brand, the country selector (once a country is selected, on every page but the start page) and the language menu on one line, so that the header never overflows horizontally and every link stays reachable. Below 600 px wide the header SHALL NOT show the language menu: the menu button's menu SHALL list both languages under a heading, after the links, with the current language marked as selected, and picking the other language SHALL change it exactly as the language menu does.

#### Scenario: Phone

- **WHEN** `/polygons-validation/upload-data` is opened at a 375×812 viewport with Costa Rica selected
- **THEN** the header shows the brand, the menu button and the country selector on one line, no header element ends beyond 375 px, and the menu lists the three links and then "Español" and "English"

#### Scenario: Phone on the start page

- **WHEN** the start page is opened at a 375×812 viewport with Colombia selected
- **THEN** the header shows the brand and the menu button on one line, without the country selector, the language menu or horizontal scroll, and the menu lists both languages

#### Scenario: Language from the menu

- **WHEN** the page is in Spanish at a 375 px viewport and the user opens the menu and picks "English"
- **THEN** the page reloads in English at the same path and query, exactly as from the language menu, and the menu closes

#### Scenario: Tablet keeps the language menu

- **WHEN** a flow page is opened at a 768×1024 viewport
- **THEN** the header shows the language menu and the menu button's menu lists only the links
