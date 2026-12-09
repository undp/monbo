## MODIFIED Requirements

### Requirement: A geo file's farms read their data from fixed attribute names

Each feature of a geo file SHALL be a farm. Without an Excel joined to it, each farm's data SHALL be read from the feature's attributes, following the selected country's upload fields. The accepted names of the core and builtin data SHALL be:
- the template's es/en headers;
- the EUDR GeoJSON names (`ProducerName`, `Area`, `ProducerCountry`);
- the names of Monbo's own GeoJSON download;
- short names for Shapefiles, whose field names have at most 10 characters (`ID`, `PRODUCTOR`, `FECHA_PROD`, `FECHA_FIN`, `CANTIDAD`, `UNIDAD`, `CULTIVO`, `AREA_HA`, `REGION`, `ASOCIACION`, `PAIS`, and `DOC1_NOM`, `DOC1_URL`, `DOC2_NOM`, `DOC2_URL`, `DOC3_NOM`, `DOC3_URL` for up to 3 documents);
- for `region` and `association`, also the country's current Spanish and English labels.

An enabled custom field SHALL be read from the attribute named as its `key` or as its Spanish or English label. Names SHALL be matched ignoring case, surrounding spaces and repeated inner spaces. A fixed name SHALL win over a label or a custom key: an attribute named as a fixed name SHALL never be read as a custom field. When several accepted names of the same data are present, the first one with a value SHALL win.

The mandatory data SHALL be producer name, production date, production quantity and unit, and crop type, plus each builtin or custom field whose `required` is true; for `documents`, at least one document link. A disabled builtin field SHALL not be read nor required, and a disabled custom field SHALL be ignored. A feature that lacks mandatory data SHALL name the missing attribute; a custom value SHALL be checked as the Excel reader checks it (see "The Excel reader follows the country's fields"), and an invalid one SHALL be an error of its feature that names the field's label and the value. A custom field's value SHALL go to the farm's `attributes` under its `key`; a farm without custom values SHALL have no `attributes`. A number written in a geo file as plain decimals (`1200.5`) SHALL be read as that number in any page language.

The optional production end date SHALL be read from `productionDateEnd` (`FECHA_FIN` in a Shapefile). In a KML or KMZ without an ID attribute, the placemark's name SHALL be the ID. An area of 0 SHALL count as missing. A `ProducerCountry` other than the selected country SHALL be rejected, as the old template's country column. The step SHALL show a help panel with the accepted names of the selected country's fields: each enabled field with its name in the page's language, its GeoJSON / KML / KMZ name and its Shapefile name, the mandatory ones marked; a disabled builtin field SHALL not be listed. Without the country's fields (still loading or failed), the core and builtin data SHALL be read as with the default configuration.

With the default configuration, a geo file SHALL be read exactly as before per-country fields.

#### Scenario: Monbo's GeoJSON download uploaded again

- **WHEN** the user drops a GeoJSON downloaded from Monbo
- **THEN** its farms are added to the list with no edits

#### Scenario: Shapefile with short names

- **WHEN** the user drops a `.zip` with a Shapefile of polygons and one of points, with fields `PRODUCTOR`, `FECHA_PROD`, `CANTIDAD`, `UNIDAD` and `CULTIVO`
- **THEN** all its farms are added, points and polygons

#### Scenario: Geo file without the data

- **WHEN** the user drops a KMZ whose placemarks only have a name on card 2
- **THEN** the file is listed as missing data, and the list offers to attach an Excel to it

#### Scenario: Shapefile with a production range

- **WHEN** the user drops a Shapefile whose features have `FECHA_PROD` `2024-01-01` and `FECHA_FIN` `2024-06-30`
- **THEN** each farm is sent with that start and end date

#### Scenario: A custom field in a GeoJSON

- **WHEN** CO has the custom field `cert_rfa` labelled "Certificación RFA", and the user drops a GeoJSON whose features have the property `cert_rfa` `RFA-123`
- **THEN** each farm has `attributes` `{"cert_rfa": "RFA-123"}`

#### Scenario: A custom field in a Shapefile

- **WHEN** the user drops, for CO, a Shapefile whose features have the field `CERT_RFA` `RFA-123`
- **THEN** each farm has `attributes` `{"cert_rfa": "RFA-123"}`

#### Scenario: A required custom field missing

- **WHEN** CO requires `cert_rfa` and the user drops a KMZ whose second placemark lacks it
- **THEN** that row shows the warning icon, its tooltip names the missing attribute `cert_rfa`, and the file says that certificación rfa is missing in 1 feature

#### Scenario: An invalid custom value

- **WHEN** CO has the `link` custom field `informe` and a feature has `informe` `javascript:alert(1)`
- **THEN** that row shows the error icon, naming the field and the value

#### Scenario: A fixed name wins

- **WHEN** CO has a custom field whose key is `cultivo`, and a Shapefile's features have `CULTIVO` `Café`
- **THEN** each farm's crop type is `Café`, and the custom field gets no value

#### Scenario: A disabled region

- **WHEN** CO has disabled `region` and a GeoJSON's features have `region` `Cauca`
- **THEN** the farms are sent without a region, and the help panel doesn't list it

#### Scenario: Documents in a geo file

- **WHEN** CO requires `documents` and a GeoJSON's first feature has `documentUrl1` `https://example.org/a.pdf` while the second has no document
- **THEN** the first farm has that document and the second is missing the document link

#### Scenario: The help panel follows the country

- **WHEN** CO requires `cert_rfa` and the user opens the help panel of card 2 in Spanish
- **THEN** it lists "Certificación RFA *" with `cert_rfa` and `CERT_RFA`
