## ADDED Requirements

### Requirement: GET /maps serves each concept once

`GET /maps` SHALL return, from a layer's attributes, only `name`, `alias`, `coverage`, `source` and
`updateFrequency`. `alias` SHALL be the layer's short name or acronym as stored ("GFW"), without
years: the web adds the coverage period's years. The response SHALL NOT have the fields
`resolution`, `contentDate` or `publishDate`, and the OpenAPI SHALL NOT declare them, even when an
attributes file still holds those keys. A layer's resolution SHALL come only from `pixelSize`, its
period only from `periodStart` and `periodEnd`, and its publication date only from
`datasetReleaseDate`.

#### Scenario: A file that still holds the old keys

- **WHEN** GFW's Spanish attributes file holds `alias: "GFW"`, `resolution: "30 x 30 metros"`,
  `contentDate: "Datos entre 2000 y 2023"` and `publishDate: "2024"`
- **THEN** `GET /maps?language=es` returns GFW with `alias: "GFW"` and none of the keys
  `resolution`, `contentDate` or `publishDate`

#### Scenario: The contract

- **WHEN** a developer runs `pnpm contracts`
- **THEN** `BaseMapData` in `openapi.json` and `schema.d.ts` has no `resolution`, `contentDate` or
  `publishDate`
