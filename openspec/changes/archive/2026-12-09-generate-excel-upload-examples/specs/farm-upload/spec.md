## MODIFIED Requirements

### Requirement: Each card has example files

Cards 1 to 3 SHALL offer example files that upload without errors under the selected country's fields, in the user's language:
- card 1: the country's template filled in, with coordinates, generated in the browser (see "The Excel examples are generated from the country's fields");
- card 2: a GeoJSON and a zipped Shapefile, with the accepted attribute names;
- card 3: a KML whose placemark names are the IDs, and its Excel, the country's option 3 template filled in, generated in the browser.

The example farms SHALL NOT carry a producer country, so they upload whatever country is selected.

#### Scenario: Uploading the option 3 examples

- **WHEN** the user downloads both card 3 examples and drops them on card 3
- **THEN** their farms are added to the list without errors

#### Scenario: Card 1's example in a configured country

- **WHEN** CO requires the custom field `rfa` and the user downloads card 1's example and drops it on card 1
- **THEN** its five farms are added to the list without errors, each with a value for `rfa`

## ADDED Requirements

### Requirement: The Excel examples are generated from the country's fields

Card 1's example and card 3's Excel example SHALL be generated in the browser from the selected country's upload fields and the page's language, like the template of the same method:
- rows 1 to 3 SHALL be that method's template for the country;
- from row 4, one row per example farm (five, four polygons and a point), with a value in every column of an enabled field that the example data has, and in every column of a required field;
- a custom field SHALL get a valid value for its type on every farm: for `text`, its example in the language when it has one of at most 500 characters, otherwise a fixed text; for `number`, a number cell; for `date`, the farm's production date; for `link`, an `https` URL;
- with the default configuration, the farms SHALL be read with the same values as the static examples before per-country fields.

The download SHALL follow the selected country like the template's: disabled while its fields load; disabled, with one message per method saying to reload the page, when they can't be loaded. No Excel example SHALL be downloaded from a static file. The files SHALL be named `ejemplo-fincas-con-coordenadas-<cc>.xlsx` and `ejemplo-datos-produccion-por-id-<cc>.xlsx` in Spanish, and `example-farms-with-coordinates-<cc>.xlsx` and `example-production-data-by-id-<cc>.xlsx` in English, with the country code in lower case.

#### Scenario: A required field the example data leaves empty

- **WHEN** CO requires `association` and the user downloads card 1's example
- **THEN** every farm of the file has an association

#### Scenario: Custom fields of every type

- **WHEN** CO has required custom fields of type `text`, `number`, `date` and `link`, and the user drops card 3's KML and Excel examples on card 3
- **THEN** the five farms are added without errors, each with the four values in `attributes`

#### Scenario: The default configuration

- **WHEN** a country without `fields.json` is selected and the user downloads card 1's example in English
- **THEN** the browser saves `example-farms-with-coordinates-<cc>.xlsx`, whose farms are read as the static example's

#### Scenario: The fields failed

- **WHEN** `GET /fields` failed for the selected country
- **THEN** card 1's template and example are disabled, and the card shows one message saying to reload the page
