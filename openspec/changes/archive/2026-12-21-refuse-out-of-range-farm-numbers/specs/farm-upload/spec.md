## ADDED Requirements

### Requirement: The notice of an out-of-range number says why

When `POST /farms/parse` refuses with `area_out_of_range` or `production_quantity_out_of_range`, the upload page's notice SHALL name the farm and the value and say that it must be a positive, finite number: «La superficie de la parcela {{farmId}} ({{value}}) debe ser un número positivo y finito.» / "The area of farm {{farmId}} ({{value}}) must be a positive, finite number.", and the same for the production quantity.

#### Scenario: A negative area in Spanish

- **WHEN** the page is in Spanish and the API refuses with `area_out_of_range` for `F02` and the value `-3`
- **THEN** the notice says «La superficie de la parcela F02 (-3) debe ser un número positivo y finito.»

#### Scenario: A production quantity in English

- **WHEN** the page is in English and the API refuses with `production_quantity_out_of_range` for `F02` and the value `-5`
- **THEN** the notice says "The production quantity of farm F02 (-5) must be a positive, finite number."
