## MODIFIED Requirements

### Requirement: Navigation on narrow screens

Below 900 px wide the header SHALL move the "Inicio", "Análisis" and "Metodología" links into a menu button, and keep the brand, the country selector (once a country is selected, on every page) and the language menu on one line, so that the header never overflows horizontally and every link stays reachable.

#### Scenario: Phone

- **WHEN** the start page is opened at a 390×844 viewport with Colombia selected
- **THEN** the header shows the brand, the menu button, the country selector and the language menu on one line, without horizontal scroll, and the menu lists the three links

## ADDED Requirements

### Requirement: One click changes the language

The header's language control SHALL open one menu that lists "Español" and "English", each named
in its own language, with the current one marked. Choosing a language SHALL switch the page to it
at once, keeping the page and its query. The control SHALL show the current language's code.

#### Scenario: Switching to English

- **WHEN** the user is on `/polygons-validation?status=valid`, opens the language control and
  chooses "English"
- **THEN** the browser goes to `/en/polygons-validation?status=valid`

#### Scenario: The current language

- **WHEN** the page is in Spanish and the user opens the language control
- **THEN** "Español" is marked as selected and choosing it only closes the menu
