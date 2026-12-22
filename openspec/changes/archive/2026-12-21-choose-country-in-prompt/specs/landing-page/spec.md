## MODIFIED Requirements

### Requirement: Country explanation before starting

When the user tries to start without a selected country, the start page SHALL show a modal titled "Primero elige el país de producción" ("Choose your country of production first" in English). It SHALL say that the country sets the analysis layers and the data to upload. Under the label "¿Dónde produces?" it SHALL list one pill per available country, as the start bar does: its name in the current language and its silhouette. While the list loads the modal SHALL show placeholders, and when it fails or is empty it SHALL say so with the start bar's messages.

Pressing a pill SHALL only mark it, and at most one pill SHALL be marked: it SHALL NOT select the country yet. No pill SHALL be marked when the modal opens. The modal's actions SHALL be "Cancelar" ("Cancel") and a primary button that reads "Continuar en {país}" ("Continue in {country}") with a pill marked, and "Continuar" ("Continue"), disabled, without one. The modal SHALL NOT show while a country is selected.

"Continuar en {país}" SHALL select the marked country exactly as the start bar's pill does, close the modal and resume the action that opened it:

- "Empezar", step card 1 and step card 2 SHALL open their stage's upload page (`/polygons-validation/upload-data`, `/territorial-analysis/upload-data`);
- "Análisis" in the header SHALL open the page that link points to;
- "Descargar plantilla" SHALL save the chosen country's template once that country's upload fields arrive, without leaving the page. If they can't be loaded, no file SHALL be saved and the card SHALL show its message. If the selected country changes before they arrive, no file SHALL be saved;
- a flow page opened without a country SHALL open that page (`country-selection`, "Module pages require a selected country").

"Cancelar", the close button, Escape and a click outside SHALL close the modal without selecting a country, without resuming the action and without moving the page.

#### Scenario: Choose and continue

- **WHEN** no country is selected, the user presses step card 2, marks the Ecuador pill in the modal and presses "Continuar en Ecuador"
- **THEN** Ecuador is the selected country and the browser opens `/territorial-analysis/upload-data`

#### Scenario: Explain, choose and start

- **WHEN** no country is selected, the user presses step card 2, closes the modal with "Cancelar", chooses the Ecuador pill in the start bar and presses step card 2 again
- **THEN** the modal does not open the second time and the browser opens `/territorial-analysis/upload-data`

#### Scenario: Focus after closing

- **WHEN** the user closes the modal with Escape
- **THEN** the page does not scroll to the start bar and no country pill takes the focus

#### Scenario: Continue needs a country

- **WHEN** the modal opens
- **THEN** no pill is marked and the primary button reads "Continuar" and is disabled

#### Scenario: Marking is not choosing

- **WHEN** the user marks the Costa Rica pill in the modal and presses "Cancelar"
- **THEN** the modal closes, no country is selected and the browser stays on the start page

#### Scenario: Template after choosing

- **WHEN** no country is selected, the user presses "Descargar plantilla", marks Colombia and presses "Continuar en Colombia"
- **THEN** once Colombia's upload fields arrive, Colombia's template is saved and the browser stays on the start page

#### Scenario: Template whose fields fail

- **WHEN** the user chooses Colombia from the modal opened by "Descargar plantilla" and `GET /fields` fails for Colombia
- **THEN** no file is saved and "Descargar plantilla" shows that the template can't be downloaded now

#### Scenario: English

- **WHEN** the user on `/en` without a country presses "Start" and marks the Ecuador pill
- **THEN** the modal is titled "Choose your country of production first" and its buttons read "Cancel" and "Continue in Ecuador"
