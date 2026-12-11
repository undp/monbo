## MODIFIED Requirements

### Requirement: The Excel examples are generated from the country's fields

Card 1's example and card 3's Excel example SHALL be generated in the browser from the selected country's upload fields and the page's language, like the template of the same method:
- rows 1 to 3 SHALL be that method's template for the country;
- from row 4, one row per example farm (five, four polygons and a point), with a value in every column of an enabled field that the example data has, and in every column of a required field;
- a custom field SHALL get a valid value for its type on every farm: for `text`, its example in the language when it has one of at most 500 characters, otherwise a fixed text; for `number`, a number cell; for `date`, the farm's production date; for `link`, an `https` URL;
- with the default configuration, the farms SHALL be read with the same values as the default example fixtures (`src/test/fixtures/upload-examples/`).

The download SHALL follow the selected country like the template's: disabled while its fields load; disabled, with one message per method saying to reload the page, when they can't be loaded. No Excel example SHALL be downloaded from a static file. The files SHALL be named `ejemplo-parcelas-con-coordenadas-<cc>.xlsx` and `ejemplo-datos-produccion-por-id-<cc>.xlsx` in Spanish, and `example-farms-with-coordinates-<cc>.xlsx` and `example-production-data-by-id-<cc>.xlsx` in English, with the country code in lower case.

#### Scenario: A required field the example data leaves empty

- **WHEN** CO requires `association` and the user downloads card 1's example
- **THEN** every farm of the file has an association

#### Scenario: Custom fields of every type

- **WHEN** CO has required custom fields of type `text`, `number`, `date` and `link`, and the user drops card 3's KML and Excel examples on card 3
- **THEN** the five farms are added without errors, each with the four values in `attributes`

#### Scenario: The default configuration

- **WHEN** a country without `fields.json` is selected and the user downloads card 1's example in English
- **THEN** the browser saves `example-farms-with-coordinates-<cc>.xlsx`, whose farms are read as the default example fixture's

#### Scenario: The Spanish name

- **WHEN** CO is selected, the page is in Spanish and the user downloads card 1's example
- **THEN** the browser saves `ejemplo-parcelas-con-coordenadas-co.xlsx`

#### Scenario: The fields failed

- **WHEN** `GET /fields` failed for the selected country
- **THEN** card 1's template and example are disabled, and the card shows one message saying to reload the page

### Requirement: Card 2's examples follow the country's fields

Card 2's GeoJSON example SHALL be generated in the browser from the selected country's upload fields and the page's language: one feature per example farm (four polygons and a point), with the attribute names of today's example (`id`, `ProducerName`, `productionDate`, `productionQuantity`, `productionQuantityUnit`, `cropType`, `Area`, `region`, `association`), without a disabled builtin field, plus each enabled custom field under its `key` with a valid value for its type (a JSON number for `number`, `yyyy-mm-dd` for `date`). Every farm SHALL have a value for every required field, the first document link for a required `documents` included. With the default configuration, its farms SHALL be read with the same values as the static GeoJSON before per-country fields. It SHALL be named `ejemplo-parcelas-con-datos-<cc>.geojson` in Spanish and `example-farms-with-data-<cc>.geojson` in English, the country code in lower case, and its download SHALL follow the selected country like the Excel examples'.

Card 2 SHALL offer the static Shapefile example only when the country's fields are loaded and every required attribute of them is one that the Shapefile fills on every feature (producer, production date, quantity and unit, crop type and region). Otherwise it SHALL NOT be offered, and, with the fields loaded, a note SHALL say to use the GeoJSON example. The Spanish Shapefile example SHALL be `ejemplo-parcelas-con-datos-shapefile.zip`, and card 3's Spanish KML example `ejemplo-parcelas-por-id.kml`.

#### Scenario: A required custom field

- **WHEN** CO requires the custom field `cert_rfa` and the user downloads card 2's GeoJSON example and drops it on card 2
- **THEN** its five farms are added without errors, each with `cert_rfa` in `attributes`

#### Scenario: The Shapefile with a required custom field

- **WHEN** CO requires `cert_rfa`
- **THEN** card 2 offers no Shapefile example, and a note says to use the GeoJSON example

#### Scenario: The Shapefile with the default configuration

- **WHEN** a country without `fields.json` is selected
- **THEN** card 2 offers the Shapefile example, which uploads without errors

#### Scenario: The Spanish static examples

- **WHEN** a country without `fields.json` is selected and the page is in Spanish
- **THEN** card 2's Shapefile link is `/files/examples/es/ejemplo-parcelas-con-datos-shapefile.zip` and card 3's KML link is `/files/examples/es/ejemplo-parcelas-por-id.kml`

#### Scenario: A disabled region

- **WHEN** CO disables `region` and the user downloads card 2's GeoJSON example
- **THEN** its features have no `region` property

#### Scenario: The fields failed

- **WHEN** `GET /fields` failed for the selected country
- **THEN** card 2's GeoJSON example is disabled with the message to reload the page, and no Shapefile example is offered
