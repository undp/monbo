## ADDED Requirements

### Requirement: A search keeps the page where it is

Typing in a search field of the web, and clearing it, SHALL update the page's `?search=` without
scrolling the page, without fetching the page again from the server and without changing the text
in the field. A selector that keeps its value in the URL, such as the results map's layer
(`?selectedMap=`), SHALL update it the same way. A change of the URL from outside the field, such
as the browser's back button, SHALL still show in the field.

#### Scenario: Typing on a phone

- **WHEN** at 375 px, with the page scrolled down to stage 2's results, the user types "Ana" in the
  search
- **THEN** the page keeps its scroll position, the list narrows to the matching farms, and the
  field reads "Ana"

#### Scenario: Clearing

- **WHEN** the user presses "Borrar la búsqueda"
- **THEN** the field empties, `?search=` leaves the URL and the page keeps its scroll position

#### Scenario: Choosing the map's layer

- **WHEN** the user chooses another layer in the results map's selector
- **THEN** `?selectedMap=` takes its id and the page keeps its scroll position

#### Scenario: Back button

- **WHEN** the URL's `?search=` changes from outside the field
- **THEN** the field shows the URL's search
