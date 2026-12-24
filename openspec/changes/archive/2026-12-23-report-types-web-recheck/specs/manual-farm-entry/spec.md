## ADDED Requirements

### Requirement: A drawn farm is checked again when the fields change

A drawn farm SHALL remember the upload fields it was last checked with. When the selected country's upload fields change after it was saved (another report chosen, or another country selected), the step SHALL check it again against the new fields' mandatory data, with the rules of the manual form's mandatory fields ("A farm can be added manually"), without opening the form and without changing the farm. A drawn farm that lacks a mandatory datum SHALL get one problem per missing field, naming the field by the label the form uses (a custom field's or a configurable built-in field's own label), and saying to edit the farm. Such a farm SHALL NOT be uploadable, like a file with an error, until the user edits it and saves it or removes it. Saving it from the form SHALL clear its problems, since the form checked it against the current fields. While the new fields load, a drawn farm SHALL keep its last check and SHALL NOT hold the list as being read. A drawn farm SHALL NOT be checked against the country: it has no file with a country column.

#### Scenario: The crop type becomes mandatory

- **WHEN** the list has a farm drawn under a report where the crop type is optional, saved without a crop type, and the user chooses a report where it is mandatory
- **THEN** the drawn farm has the problem «Falta «Tipo de cultivo» en esta parcela dibujada. Edítala para completarlo.», the list can't be uploaded, and the footer counts the farm with problems

#### Scenario: Editing fixes it

- **WHEN** the user opens that drawn farm, enters a crop type and saves
- **THEN** the drawn farm has no problems and the list can be uploaded

#### Scenario: Back to a report that doesn't ask for it

- **WHEN** the user chooses again the report where the crop type is optional
- **THEN** the drawn farm has no problems

#### Scenario: A custom field of the new report

- **WHEN** a drawn farm without the custom value `cert_rfa` is listed and the user chooses a report where "Certificación RFA" is mandatory
- **THEN** the drawn farm has a problem naming "Certificación RFA"

#### Scenario: Fields still loading

- **WHEN** the user selects another country with a drawn farm listed and that country's fields haven't arrived
- **THEN** the drawn farm keeps its last check until they arrive, and is then checked against them
