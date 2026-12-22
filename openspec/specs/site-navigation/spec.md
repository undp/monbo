# site-navigation Specification

## Purpose
TBD - created by archiving change new-landing. Update Purpose after archive.
## Requirements
### Requirement: Header brand

The header SHALL show, on every page, the Monbo logo followed by a thin separator and UNDP's official logo: the "PNUD" version when the page is in Spanish and the "UNDP" version when it is in English. The Monbo logo SHALL show the wordmark alone, without "By UNDP". Activating the logo SHALL open the start page. On the start page the Monbo logo SHALL be the white version; on every other page, the regular one. The UNDP logo SHALL be the official blue version on both.

#### Scenario: Spanish brand

- **WHEN** a user opens `/polygons-validation` in Spanish
- **THEN** the header shows the Monbo logo without "By UNDP" and the official "PNUD" logo

#### Scenario: English brand

- **WHEN** a user opens `/en`
- **THEN** the header shows the white Monbo logo without "By UNDP" and the official "UNDP" logo

#### Scenario: Language change

- **WHEN** a user on a Spanish page switches the language to English
- **THEN** the "PNUD" logo is replaced by the "UNDP" logo

### Requirement: Header navigation links

The header SHALL show the links "Inicio", "Análisis" and "Metodología" ("Home", "Analysis", "Methodology" in English) after the brand, on the light and the dark header. On the admin pages, the login included, the header SHALL show "Volver al inicio" ("Back to home" in English) and "Metodología" instead: "Volver al inicio" SHALL open the start page in the current language, and "Inicio" and "Análisis" SHALL NOT be shown. The link of the current section SHALL be marked as active (`aria-current="page"`).

- "Inicio" SHALL open the start page. It SHALL be active on the start page.
- "Análisis" SHALL resume the flow: it SHALL open the last flow page the user opened in this flow, while that page still has what it shows (the validation results need validation results, the analysis results and the report need analysis results, the layers page needs loaded farms; an upload page always qualifies). Otherwise it SHALL open the territorial analysis page when an analysis result exists, the polygon validation page when validation results exist, and the stage 1 upload page otherwise. The remembered page SHALL be dropped with the rest of the flow. On the start page without a selected country, activating it SHALL open the country explanation (`landing-page`, "Country explanation before starting") and stay there; opening the link in a new tab or window SHALL keep working. It SHALL be active on every page under `/polygons-validation`, `/territorial-analysis` and `/report-generation`.
- "Metodología" SHALL open the documentation page (`/documentation`) in the current language. It SHALL be active there.

The header SHALL NOT show the former module buttons ("Validación polígonos", "Análisis deforestación", "Generación reporte"); their removal belongs to GC-10.

#### Scenario: Start the analysis from the header

- **WHEN** a country is selected, no farms are loaded and the user clicks "Análisis" on the start page
- **THEN** the browser opens `/polygons-validation/upload-data`

#### Scenario: Resume after an analysis

- **WHEN** an analysis result exists, no flow page was opened in this flow yet, and the user, on the documentation page, clicks "Análisis"
- **THEN** the browser opens `/territorial-analysis`

#### Scenario: Back to the report

- **WHEN** analysis results exist, the user was on the report, opened the documentation and clicks "Análisis"
- **THEN** the browser opens `/report-generation`

#### Scenario: The remembered page lost its results

- **WHEN** the user was on the report, the country was changed (dropping the flow) and the user clicks "Análisis"
- **THEN** the browser opens `/polygons-validation/upload-data`

#### Scenario: Active link

- **WHEN** the user is on `/territorial-analysis/upload-data`
- **THEN** "Análisis" is marked as the current page and "Inicio" and "Metodología" are not

#### Scenario: Admin pages

- **WHEN** a logged-in admin is on `/admin/layers`
- **THEN** the header shows "Volver al inicio" and "Metodología", and not "Inicio" or "Análisis"

#### Scenario: Back to home from the admin

- **WHEN** a user on `/en/admin` clicks "Back to home"
- **THEN** the browser opens `/en`

#### Scenario: Analysis from the start page without a country

- **WHEN** no country is selected and the user clicks "Análisis" on the start page, in the bar or in the narrow-screen menu
- **THEN** the country explanation opens and the browser stays on the start page

#### Scenario: Analysis from the methodology without a country

- **WHEN** no country is selected and the user clicks "Análisis" on `/documentation`
- **THEN** the browser ends on the start page with the country explanation open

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

### Requirement: One click changes the language

The header's language control SHALL open one menu that lists "Español" and "English", each named
in its own language, with the current one marked. Choosing a language SHALL switch the page to it
at once, keeping the page and its query. The control SHALL show the current language's code.

The chosen language SHALL hold for every later navigation inside the app (buttons, links and
in-app redirects), until the user chooses another one: every in-app navigation SHALL go to the
path in the current page's language. Only the language control SHALL change the saved language
(the `NEXT_LOCALE` cookie). When a language is saved, a URL in the other language (for example a
shared `/en/...` link while Spanish is saved) SHALL redirect to the same page in the saved
language, and SHALL NOT change the saved language. A first visit without a saved language SHALL
show the language of the URL it opens and save it.

#### Scenario: Switching to English

- **WHEN** the user is on `/polygons-validation?status=valid`, opens the language control and
  chooses "English"
- **THEN** the browser goes to `/en/polygons-validation?status=valid`

#### Scenario: The current language

- **WHEN** the page is in Spanish and the user opens the language control
- **THEN** "Español" is marked as selected and choosing it only closes the menu

#### Scenario: Back to Spanish, then start the flow

- **WHEN** the user is on `/en`, chooses "Español" and then presses "Empezar en Colombia"
- **THEN** the browser opens `/polygons-validation/upload-data` in Spanish

#### Scenario: Navigation keeps the page's language

- **WHEN** the page is in English, English is the saved language and the user starts stage 1 without farms
- **THEN** the browser goes to `/en/polygons-validation/upload-data`

#### Scenario: A link in another language opens in the saved language

- **WHEN** the saved language is Spanish and the user opens `/en/documentation`
- **THEN** the browser is redirected to `/documentation`, in Spanish, and the saved language
  stays Spanish

#### Scenario: First visit

- **WHEN** a user without a saved language opens `/en`
- **THEN** the page is in English and English becomes the saved language

### Requirement: Prefetching stays bounded after a language change

Changing the language SHALL NOT make the browser repeat a prefetch request without end. After a
language change, each link on the page SHALL be prefetched a bounded number of times, as on a
fresh load of the same page.

#### Scenario: English to Spanish on the start page

- **WHEN** the user opens `/en`, switches to "Español" and stays on the start page for 3 seconds
  in a production build
- **THEN** the browser sends no more than a few dozen RSC requests in total, and none for
  `/documentation` repeats endlessly

