## ADDED Requirements

### Requirement: An attribute written in different case is one attribute

When a geo file names the same attribute with different case or spacing in different features, or twice in one feature (`certificac` and `CERTIFICAC`), the web SHALL read it as one attribute and, in each feature, SHALL take the spelling that has a value. A spelling without a value SHALL NOT hide one that has a value, whatever their order in the feature.

#### Scenario: Two spellings across features

- **WHEN** CO has the custom field `certificac` labelled "Certificación RFA", and a GeoJSON's first feature has `certificac` `RFA-G-101` while its third has `CERTIFICAC` `RFA-G-103`
- **THEN** the first farm has `attributes` `{"certificac": "RFA-G-101"}` and the third `{"certificac": "RFA-G-103"}`, and the file is not listed as missing data

#### Scenario: The empty spelling comes last

- **WHEN** the import answers a feature with `CERTIFICAC` `RFA-G-103` followed by `certificac` null
- **THEN** that farm has `attributes` `{"certificac": "RFA-G-103"}`

### Requirement: A geo file's mixed column keeps the ambiguity check

An ambiguous text number in a GeoJSON column whose other features hold numbers SHALL be rejected as any other ambiguous text number (see "Ambiguous text numbers are rejected"): the upload SHALL NOT read it as a decimal.

#### Scenario: The review's file 07

- **WHEN** the user drops a GeoJSON whose features have `"productionQuantity": 1500`, and one, `QA-G-202`, has `"productionQuantity": "1.200"`
- **THEN** the row of `QA-G-202` shows the ambiguous-number error naming the production quantity and the value `1.200`, the file can't be uploaded, and the other farms have the production quantity 1500

## MODIFIED Requirements

### Requirement: Messages say what to do

A source's problem SHALL say what the user can do about it, not only what is wrong:
- **a geo file missing data:** the missing fields and how many features miss them, and that the Excel can be attached with their IDs (option 3), or the attributes added to the file. When at most 3 features miss data, the message SHALL also name each of them, by its position and its ID when it has one, as the feature errors name them;
- **IDs that don't match between a geo file and its Excel:** how many, and that each feature's ID (or a KML placemark's name) must be its row's ID;
- **an ID in two sources:** to remove or fix one of them.

#### Scenario: A KMZ from Google Earth on card 2

- **WHEN** the user drops on card 2 a KMZ whose 12 placemarks only have a name
- **THEN** the list says that producer name, production date, quantity, unit and crop type are missing in 12 features, and offers to attach the Excel with their IDs

#### Scenario: One feature missing data is named

- **WHEN** the page is in Spanish, CO requires `certificac`, and only the third feature of a GeoJSON, with ID `QA-G-103`, lacks it
- **THEN** the notice reads "Faltan datos en 1 elemento (certificación rfa): elemento 3 (ID QA-G-103). Adjunta el Excel de producción con su ID, o agrega esos atributos al archivo."

#### Scenario: More than 3 features missing data

- **WHEN** 4 features lack the crop type
- **THEN** the notice says that the crop type is missing in 4 features and names none of them
