## Why

The report type select sits at the top of the «¿Cómo tienes tus polígonos o puntos?» card, where it reads as one more upload option. The user asked to give it more weight: its own card above that one, keeping the dropdown.

## What Changes

- On both stages' upload pages, the «Tipo de informe» select moves into its own section, «¿Qué tipo de informe quieres generar?» / "Which type of report do you want to create?", with a subtitle, placed above «¿Cómo tienes tus polígonos o puntos?». The select itself (a dropdown with the chosen report's description under it) doesn't change.
- The section appears only when the country has more than one report, like the select today. With one report, or while the reports are unknown, the page shows no empty card.
- The embedded variant of the upload step keeps the select at the top of its column.
- New texts in `es` and `en`.

## Non-goals

- Cards or radio buttons instead of the dropdown (the user chose to keep the dropdown).
- Any change to how the chosen report is kept, sent or re-read (`report-types`).
- The admin pages and the API (`report-own-fields-api`, `report-own-fields-admin-web`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: "The upload step offers the country's report types" places the select in its own section above the upload methods.

## Impact

- Web: `components/page/uploadData/FarmsUploadStep.tsx`, `ReportTypeSelect.tsx`, new `ReportTypeSection.tsx`, `locales/{es,en}/common.json`, and their tests.
