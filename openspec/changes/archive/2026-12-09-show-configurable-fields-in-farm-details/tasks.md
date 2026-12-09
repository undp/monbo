All work is in `apps/web`. Groups 1 and 2 are mutually disjoint; group 3 depends on both and
group 4 only touches locales. Run tests from `apps/web` with `pnpm exec vitest run <path>`.
Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <literal> --replace <literal> --test <test>`
on the post-change tree (all tripwires here are regression guards of new behaviour: there is no
pre-change code to see red). Write the code so each `--find` literal appears exactly as given.

## 1. Type-aware value formatter

Globs: apps/web/src/utils/fieldValues.ts, apps/web/src/utils/fieldValues.test.ts

- [x] 1.1 Create `apps/web/src/utils/fieldValues.ts` with `isHttpUrl(text: string): boolean`
  (`new URL` in a try/catch; true only for `url.protocol === "http:" || url.protocol === "https:"`
  with a non-empty `url.host`) and `formatFieldValue(value, type, language)` returning
  `{ text, href }` as in design Decision 3: `number` → `formatDeclaredNumber` when the value is a
  number, as written otherwise; `date` → `formatReportDate(String(value), language)`; `link` →
  `{ text: value, href: isHttpUrl(value) ? value : null }`; `text` → as written; `href` is null
  for every type but `link`. Short doc comment saying CAMPOS-7 can reuse it.
- [x] 1.2 Tests in `apps/web/src/utils/fieldValues.test.ts`:
  - `number` 1234.5 → "1.234,5" in `es` and "1,234.5" in `en`; 0.125 keeps every decimal;
  - `date` "2026-03-05" → "5 Mar 2026" in `en` and the `es` equivalent (assert the actual
    `date-fns` output); a non-date string is shown as written;
  - `link` `https://example.org/a` and `http://example.org` → `href` equals the value;
    `javascript:alert(1)`, `ftp://example.org`, `example.org` and `https://` → `href` null and
    `text` unchanged;
  - `text` is returned unchanged with `href` null.
  - Mutant (regression guard): `--find 'url.protocol === "https:"' --replace 'url.protocol === "ftp:"'`
    → the `https` link test goes red.
  - Mutant (regression guard): `--find 'href: isHttpUrl(value) ? value : null' --replace 'href: value'`
    → the `javascript:` test goes red.

## 2. Configurable rows of a farm

Globs: apps/web/src/utils/farmFieldRows.ts, apps/web/src/utils/farmFieldRows.test.ts

- [x] 2.1 Create `apps/web/src/utils/farmFieldRows.ts` with `configurableFieldRows(farm, fields,
  language, documentName)` per design Decisions 1 and 3: iterate `fields` in order, skip `core`
  and every field with `!field.enabled`, label with `localizedText(field.label, language)`, take
  builtin `region`/`association` when non-blank (text), `documents` when non-empty (one value per
  document, name or `documentName(index + 1)`, `href` only through `isHttpUrl`), and a custom
  field when `farm.attributes[field.id]` is present and not a blank string (through
  `formatFieldValue`). Row `id` is `field.id`.
- [x] 2.2 Tests in `apps/web/src/utils/farmFieldRows.test.ts`, using
  `@/test/fixtures/defaultUploadFields.json` and `makeFarm` from `@/test/factories`:
  - default fields + a farm without region, association, documents or attributes → `[]`;
  - default fields + a farm with region "Alajuela" → one `region` row labelled "Región" (es) /
    "Region" (en);
  - a custom `rfa` (text, label "Certificación RFA") with a value → its row, positioned as in the
    fields list (place it between two builtins and assert the order);
  - the same custom field without a value, and with `"  "` → no row;
  - a disabled custom field with a value and a disabled `region` with a value → no row;
  - an `attributes` key no field names → no row;
  - documents: two documents, one with an empty name → values "Doc A" and `documentName(2)`,
    each with its `href`; a document whose URL is not `http(s)` → `href` null;
  - a `number` and a `date` custom field are formatted (delegates to `formatFieldValue`).
  - Mutant (regression guard): `--find '!field.enabled' --replace 'false'` → the disabled-field
    test goes red.
  - Mutant (regression guard): `--find 'field.kind === "core"' --replace 'false'` → the default
    fields test goes red (core fields would produce rows or crash).

## 3. Farm details panel

Globs: apps/web/src/components/page/territorialAnalysis/FarmDetails.tsx, apps/web/src/components/page/territorialAnalysis/FarmDetails.test.tsx

- [x] 3.1 In `FarmDetails.tsx`, read `fields` from `useUploadFields()` and insert
  `configurableFieldRows(farm, fields ?? [], i18n.language, (number) =>
  t("territorialAnalysis:farmDetails.document", { number }))` after the crop type row and before
  the layer result row. Each row gets a stable `key` (`producer`, `id`, `area`, `cropType`,
  `field:<id>`, `result`) instead of its label. Values render one per line; a value with `href`
  renders as MUI `Link` with `href`, `target="_blank"` and `rel="noopener noreferrer"`; the value
  cell gets `overflowWrap: "anywhere"`. Labels keep the trailing `:`. No new `fontSize`.
- [x] 3.2 Tests in `FarmDetails.test.tsx` (extend `renderDetails` to accept `uploadFields`, default
  `null` so the existing tests keep their meaning):
  - with `uploadFields` = default fixture and a farm without configurable values, the labels shown
    are exactly "Productor:", "Polígono:", "Área:", "Tipo de cultivo:" and the result label (assert
    the full list, in order — use the actual Spanish strings of those keys);
  - with `uploadFields: null` the same list;
  - a custom "Certificación RFA" with a value appears with its value, after the crop type and
    before the result; without a value it does not appear;
  - a disabled custom field with a value does not appear;
  - a `link` field with `https://example.org/cert.pdf` renders a link (`getByRole("link")`) with
    that `href`, `target="_blank"` and `rel` containing `noopener`; one with
    `javascript:alert(1)` renders no link and shows the text.
  - Mutant (regression guard): `--find 'target="_blank"' --replace 'target="_self"'` → the link
    test goes red.

## 4. i18n

Globs: apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 4.1 Add `farmDetails.document`: es "Documento {{number}}", en "Document {{number}}".
- [x] 4.2 `pnpm exec vitest run src/locales/locales.test.ts` passes (parity).

## 5. Checks

- [ ] 5.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, and
  `pnpm exec vitest run src/utils/fieldValues.test.ts src/utils/farmFieldRows.test.ts src/components/page/territorialAnalysis/FarmDetails.test.tsx src/locales/locales.test.ts src/config/typeScale.test.ts`
  pass.
