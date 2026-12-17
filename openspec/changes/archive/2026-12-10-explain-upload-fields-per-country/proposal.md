## Why

The per-country upload fields project (undp/monbo#236) made the template, the required data and the examples depend on the selected country, but the user help (`apps/web/src/content/documentation/{es,en}/upload.md`) still lists one fixed set of required and optional attributes, and `CLAUDE.md` still says the server writes only layers. CAMPOS-9 (undp/monbo#245) requires the help to explain that the fields depend on the country, and the repository guidance to match the code.

## What Changes

- The upload help says, with every detail closed, that the required data depend on the country, within the page's 1,400-word cap; its "More detail" explains the country's template, required columns, own fields, turned-off base fields, the downloads waiting for the country's fields and the ambiguous text numbers.
- The geo attribute lists of the help say that a country can require more fields, list the document attributes and say how a country's own fields are read.
- A documentation test pins the country dependence in both languages.
- `CLAUDE.md`: the admin also writes each country's `categories.json` and `fields.json`; upload fields come from `GET /fields` and are never hard-coded in the web; the upload examples are generated too; a field's key and type never change; the security line covers `link` fields and `attributes`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `methodology-documentation`: "The upload section explains how farms come in" adds the data by country.

## Non-goals

- Pages under `docs/`: the `documenter` stage updates them once over the settled batch.
- Changing the app's behaviour or any i18n key.

## Impact

- `apps/web/src/content/documentation/es/upload.md`, `apps/web/src/content/documentation/en/upload.md`, `apps/web/src/utils/documentation.test.ts`, `CLAUDE.md`.
- `openspec/specs/methodology-documentation/spec.md`, through this change's archive.
