## MODIFIED Requirements

### Requirement: Text numbers follow the request's locale

`POST /farms/parse` SHALL read a number sent as text (the production quantity, the area and each custom `number` value) in the format of the request's `locale`, after removing spaces:

- `es`: an optional `-`, digits, optionally grouped by `.` in threes after a first group of one to three digits that doesn't start with `0`, and an optional `,` followed by digits (`1234,5`, `1.234,5`, `3,50`); the points SHALL be removed and the comma SHALL be the decimal separator;
- `en`: an optional `-`, digits, optionally grouped by `,` in threes after a first group of one to three digits that doesn't start with `0`, and an optional `.` followed by digits (`1234.5`, `1,234.5`, `3.50`); the commas SHALL be removed and the point SHALL be the decimal separator.

A JSON number SHALL be taken as it is, in either locale. A text number in any other format SHALL be answered with 400, never 500, with a message that names the data (the production quantity, the area, or the custom field as in "The parse route validates each farm against its country's fields"), quotes the value and says how the request's locale writes decimals: with a comma and an optional point between thousands for `es` (`1.234,5`), with a point and an optional comma between thousands for `en` (`1,234.5`).

#### Scenario: The reported area

- **WHEN** a farm of CO is sent with `locale=es` and `area` `"3.50"`
- **THEN** the API answers 400 and the message names the area, quotes `3.50` and says that in Spanish decimals are written with a comma

#### Scenario: A decimal comma in Spanish

- **WHEN** a farm is sent with `locale=es` and `area` `"3,50"`
- **THEN** the API answers 200 and the farm's declared area is 3.5 ha

#### Scenario: Thousands in each locale

- **WHEN** a farm is sent once with `locale=es` and `productionQuantity` `"1.234,5"`, and once with `locale=en` and `"1,234.5"`
- **THEN** both answers have the production quantity 1234.5

#### Scenario: A decimal point in English

- **WHEN** a farm is sent with `locale=en` and `area` `"3.50"`
- **THEN** the API answers 200 and the farm's declared area is 3.5 ha

#### Scenario: A JSON number

- **WHEN** a farm is sent with `locale=es` and `productionQuantity` `3.5` as a JSON number
- **THEN** its production quantity is 3.5

#### Scenario: A zero-led group in Spanish

- **WHEN** a farm is sent with `locale=es` and `area` `"0.500"`
- **THEN** the API answers 400 with `invalid_area`, and the message quotes `0.500` and says that in Spanish decimals are written with a comma

#### Scenario: A zero-led group in English

- **WHEN** a farm is sent with `locale=en` and `productionQuantity` `"0,500"`
- **THEN** the API answers 400 with `invalid_production_quantity`

#### Scenario: A decimal below one

- **WHEN** a farm is sent once with `locale=es` and `area` `"0,5"`, and once with `locale=en` and `area` `"0.5"`
- **THEN** both answers have the declared area 0.5 ha

## ADDED Requirements

### Requirement: Out-of-range area and production quantity are refused

`POST /farms/parse` SHALL refuse, with 400, a farm whose area or production quantity is negative or not finite, whether it was sent as text or as a JSON number: with the code `area_out_of_range` or `production_quantity_out_of_range`, the params `farmId` and `value` (the value as sent, cut to 40 characters), and an English message that says it must be a positive, finite number. An area of 0 SHALL keep meaning the default point area, and a production quantity of 0 SHALL be accepted. A custom `number` field SHALL keep its own rules.

#### Scenario: A negative area

- **WHEN** a farm is sent with `locale=es` and `area` `"-3"`
- **THEN** the API answers 400 with `area_out_of_range`, `farmId` the farm's ID and `value` `-3`, never `polygon_generation_error`

#### Scenario: An overflowing production quantity

- **WHEN** a farm is sent with a `productionQuantity` of 400 nines as text
- **THEN** the API answers 400 with `production_quantity_out_of_range`, and `value` is its first 40 characters

#### Scenario: An overflowing area

- **WHEN** a farm is sent with an `area` of 400 nines as text
- **THEN** the API answers 400 with `area_out_of_range`, never 200 with a null area

#### Scenario: A negative JSON production quantity

- **WHEN** a farm is sent with `productionQuantity` the JSON number `-5`
- **THEN** the API answers 400 with `production_quantity_out_of_range`

#### Scenario: Zero

- **WHEN** a point is sent with `area` `0` and `productionQuantity` `0`
- **THEN** the API answers 200, the point has the default point area and the production quantity is 0
