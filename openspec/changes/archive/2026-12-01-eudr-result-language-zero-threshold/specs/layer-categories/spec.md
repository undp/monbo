## MODIFIED Requirements

### Requirement: Built-in deforestation category

Every country SHALL have a category with id `deforestation`. When the country has no `categories.json`, when its file is readable and has no entry with id `deforestation`, or in the legacy flat layout, the API SHALL synthesize it on read with: `name` "Deforestación" / "Deforestation", `icon` `forest`, `color` `#c62828`, `polarity` `avoid`, `threshold_percentage` `null`, `result_labels` ok "Sin pérdida detectada" / "No loss detected" and flagged "Requiere verificación" / "Requires verification", `temporal` `true`, and `enabled` `true`. The labels SHALL state what the analysis detected, never a risk conclusion such as "deforestation-free", which belongs to the operator. When the file defines `deforestation`, the stored definition SHALL be used instead, entirely. When the stored `deforestation` is rejected, or the file is unreadable, the built-in definition SHALL NOT be used, so a country's own threshold is never silently replaced by the global one. No file SHALL need to be written for existing layers to keep working.

#### Scenario: Invalid stored deforestation category

- **WHEN** CO's `categories.json` defines `deforestation` with `threshold_percentage: 150`
- **THEN** CO has no `deforestation` category, and its layers in that category are hidden from `GET /maps` and tagged `invalid_category`

#### Scenario: Share without categories

- **WHEN** the share has CO's `index.json` with GFW, TMF, and IDEAM, none with a `category_id`, and no `categories.json`
- **THEN** `GET /categories?country=CO` returns only `deforestation` with `polarity: "avoid"`, and `GET /maps?country=CO` returns `categoryId: "deforestation"` for all three layers

#### Scenario: Stored deforestation category

- **WHEN** CO's `categories.json` defines `deforestation` with `threshold_percentage: 5`
- **THEN** `GET /categories?country=CO` returns one `deforestation` category with `thresholdPercentage: 5`

#### Scenario: Built-in labels

- **WHEN** CO has no `categories.json` and a client calls `GET /categories?country=CO`
- **THEN** `deforestation` has `resultLabels` ok "Sin pérdida detectada" / "No loss detected" and flagged "Requiere verificación" / "Requires verification"

#### Scenario: Stored labels win

- **WHEN** CO's `categories.json` defines `deforestation` with the ok label "Libre de deforestación"
- **THEN** `GET /categories?country=CO` returns that stored label, not the built-in one
