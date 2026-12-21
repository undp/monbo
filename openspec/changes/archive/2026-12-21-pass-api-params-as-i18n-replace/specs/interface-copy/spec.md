## ADDED Requirements

### Requirement: API params are interpolated as values

A text the web builds from params sent by the API (a parse refusal, a field refusal, a geo import issue, a raster issue) SHALL pass those params to i18next only as interpolation values, never as options of `t`, so a param named like an i18next option (`lng`, `ns`, `context`, `defaultValue`, `returnObjects`) SHALL be interpolated, or ignored if the text has no placeholder for it, and SHALL NOT change the language, namespace, key or fallback of the text, nor make it throw. A `count` param SHALL also select the plural form.

#### Scenario: A geo issue with a param named lng

- **WHEN** `/farms/import` reports an issue whose params include `lng: -200`
- **THEN** the issue's text is built in the page's language without throwing

#### Scenario: A raster issue with a param named defaultValue

- **WHEN** a raster job reports an unknown issue code whose params include `defaultValue: "x"`
- **THEN** the text is the API's message, not `x`
