## MODIFIED Requirements

### Requirement: Confirming the list keeps the results that still describe it

Stage 2's "Elegir capas" SHALL compare the upload list with the one the loaded farms were parsed
from. When the list changed, the new farms SHALL replace the earlier ones, and the validation
results and the analysis results of the earlier farms SHALL be dropped. When it didn't change,
"Elegir capas" SHALL keep the farms, the validation results and the analysis results, and go to the
layers page, without asking. Stage 1's "Validar polígonos" SHALL always parse and validate the list again,
and drop the analysis results, as it does today.

Before either button drops an analysis that exists (outdated or not), the page SHALL ask for a
confirmation, in a warning dialog titled "Se borrará el análisis" ("The analysis will be deleted")
with "Cancelar" and "Continuar" ("Cancel", "Continue"), the destructive answer not in the flow's
blue:
- stage 1's "Validar polígonos": "Si validas de nuevo, se borra el análisis. ¿Continuar?" ("If you validate
  again, the analysis is deleted. Continue?");
- stage 2's "Elegir capas" with a changed list: "La lista cambió: si continúas, se borran la
  validación y el análisis. ¿Continuar?" ("The list changed: if you continue, the validation and the
  analysis are deleted. Continue?"), or, when there is no validation, "La lista cambió: si
  continúas, se borra el análisis. ¿Continuar?" ("The list changed: if you continue, the analysis is
  deleted. Continue?").

"Cancelar" SHALL close the dialog and change nothing; "Continuar" SHALL do what the button does
without the dialog. Without an analysis, neither button SHALL ask.

Emptying the list SHALL NOT drop the loaded farms or their results by itself. While farms are
loaded, both upload pages SHALL keep their bottom bar with an emptied list, saying it is empty,
with the button off until the list has a farm again.

#### Scenario: An unchanged list

- **WHEN** the user analysed the farms of an Excel, opened the stage 2 upload page through "Ver
  polígonos" and pressed "Elegir capas" without changes
- **THEN** no dialog opens, the layers page opens, and stage 2 still has its results

#### Scenario: A row deleted

- **WHEN** the user validated and analysed the farms of an Excel, opened the stage 2 upload page,
  deleted a row and pressed "Elegir capas"
- **THEN** a dialog says "La lista cambió: si continúas, se borran la validación y el análisis.
  ¿Continuar?"; after "Continuar" the layers page opens with one polygon fewer, and the earlier
  validation and analysis results are dropped

#### Scenario: Cancelling on stage 2

- **WHEN** the same dialog is open and the user presses "Cancelar"
- **THEN** the dialog closes, the user stays on the upload page, and the farms, the validation and
  the analysis are kept

#### Scenario: A changed list after a direct analysis

- **WHEN** the user analysed farms directly on stage 2, without a validation, changed the list and
  pressed "Elegir capas"
- **THEN** the dialog says "La lista cambió: si continúas, se borra el análisis. ¿Continuar?"

#### Scenario: A changed list without an analysis

- **WHEN** the user validated the farms, added a file on the stage 2 upload page and pressed
  "Elegir capas", with no analysis yet
- **THEN** no dialog opens, and the layers page opens with the new farms

#### Scenario: Validating again an unchanged list

- **WHEN** the user analysed the farms of an Excel, opened the stage 1 upload page and pressed
  "Validar polígonos" without changes
- **THEN** a dialog says "Si validas de nuevo, se borra el análisis. ¿Continuar?"; after
  "Continuar" the farms are validated again and the analysis results are dropped; after
  "Cancelar" nothing changes

#### Scenario: Validating without an analysis

- **WHEN** no analysis exists and the user presses "Validar polígonos" on stage 1
- **THEN** no dialog opens and the farms are validated

#### Scenario: The list emptied

- **WHEN** the user analysed the farms of an Excel, opened the stage 2 upload page and pressed
  "Quitar todos"
- **THEN** the bar stays, says the list is empty, and its "Elegir capas" is off; the farms and their
  results stay until a new list is confirmed
