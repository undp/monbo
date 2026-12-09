## ADDED Requirements

### Requirement: Card 2's examples follow the country's fields

Card 2's GeoJSON example SHALL be generated in the browser from the selected country's upload fields and the page's language: one feature per example farm (four polygons and a point), with the attribute names of today's example (`id`, `ProducerName`, `productionDate`, `productionQuantity`, `productionQuantityUnit`, `cropType`, `Area`, `region`, `association`), without a disabled builtin field, plus each enabled custom field under its `key` with a valid value for its type (a JSON number for `number`, `yyyy-mm-dd` for `date`). Every farm SHALL have a value for every required field, the first document link for a required `documents` included. With the default configuration, its farms SHALL be read with the same values as the static GeoJSON before per-country fields. It SHALL be named `ejemplo-fincas-con-datos-<cc>.geojson` in Spanish and `example-farms-with-data-<cc>.geojson` in English, the country code in lower case, and its download SHALL follow the selected country like the Excel examples'.

Card 2 SHALL offer the static Shapefile example only when the country's fields are loaded and every required attribute of them is one that the Shapefile fills on every feature (producer, production date, quantity and unit, crop type and region). Otherwise it SHALL NOT be offered, and, with the fields loaded, a note SHALL say to use the GeoJSON example.

#### Scenario: A required custom field

- **WHEN** CO requires the custom field `cert_rfa` and the user downloads card 2's GeoJSON example and drops it on card 2
- **THEN** its five farms are added without errors, each with `cert_rfa` in `attributes`

#### Scenario: The Shapefile with a required custom field

- **WHEN** CO requires `cert_rfa`
- **THEN** card 2 offers no Shapefile example, and a note says to use the GeoJSON example

#### Scenario: The Shapefile with the default configuration

- **WHEN** a country without `fields.json` is selected
- **THEN** card 2 offers the Shapefile example, which uploads without errors

#### Scenario: A disabled region

- **WHEN** CO disables `region` and the user downloads card 2's GeoJSON example
- **THEN** its features have no `region` property

#### Scenario: The fields failed

- **WHEN** `GET /fields` failed for the selected country
- **THEN** card 2's GeoJSON example is disabled with the message to reload the page, and no Shapefile example is offered
