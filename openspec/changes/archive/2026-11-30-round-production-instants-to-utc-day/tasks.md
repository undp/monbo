## 1. Round zoned instants to the UTC day

Files: apps/web/src/utils/productionDate.ts, apps/web/src/utils/productionDate.test.ts

- [x] 1.1 In `readProductionDay`, read a date-time with a zone as the UTC day of instant plus 12 hours; keep the date part for one without a zone.
- [x] 1.2 Test zoned instants from Madrid, Bogotá, Tokyo and a `+01:00` offset in every tested browser time zone.

## 2. Keep the production date columns as text in the templates

Files: apps/web/public/files/*.xlsx, apps/web/src/utils/excelTemplates.test.ts

- [x] 2.1 Set the text number format on C4:D940 of the four upload templates.
- [x] 2.2 Test that C4, D4, C200 and D200 are text in both templates and both locales.
