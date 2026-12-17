## MODIFIED Requirements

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

- **WHEN** the page is in English and the user starts stage 1 without farms
- **THEN** the browser goes to `/en/polygons-validation/upload-data`, whatever the saved language

#### Scenario: A link in another language opens in the saved language

- **WHEN** the saved language is Spanish and the user opens `/en/documentation`
- **THEN** the browser is redirected to `/documentation`, in Spanish, and the saved language
  stays Spanish

#### Scenario: First visit

- **WHEN** a user without a saved language opens `/en`
- **THEN** the page is in English and English becomes the saved language
