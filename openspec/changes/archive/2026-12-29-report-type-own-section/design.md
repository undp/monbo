## Context

Third change of the iteration. Today (lines opened in this run):

- `ReportTypeSelect` renders `null` with at most one report or while the reports are `null` (`apps/web/src/components/page/uploadData/ReportTypeSelect.tsx:14`), and otherwise a `TextField select` labelled `common:farmsUpload:reportType:label` with the chosen report's description as helper text and `sx={{ marginBottom: 2 }}` (`ReportTypeSelect.tsx:19-35`).
- `FarmsUploadStep` puts it first inside `picker` (`apps/web/src/components/page/uploadData/FarmsUploadStep.tsx:468-470`), whose wrapper fades to `opacity: 0.5` when the step is disabled (`:469`). In the `page` variant, `picker` is the body of the `FlowSection` titled `common:farmsUpload:methodsTitle` (`:668-677`); in the `embedded` variant it is the first child of a flex column with `gap: 2` (`:719-720`). Both upload pages use `variant="page"` (`PolygonsValidationUploadDataPageContent.tsx:268`, `TerritorialAnalysisUploadDataPageContent.tsx:192`); `embedded` is the default (`FarmsUploadStep.tsx:180`).
- `FlowSection` is a `section` labelled by its title, with an icon tile, an `h2` and an optional subtitle (`apps/web/src/components/page/flow/FlowSection.tsx:19-70`).
- `DescriptionOutlinedIcon` is already used in the step (`FarmsUploadStep.tsx:12`).
- Texts: `common.farmsUpload.reportType.label` (`locales/es/common.json:211-213`, `locales/en/common.json:211-213`); `methodsTitle` at `:335`.

## Goals / Non-Goals

**Goals:** a section of its own for the select, above the methods, only when there is a choice.

**Non-Goals:** changing the select's behaviour, its options or the flow state.

## Decisions

### D1. A `ReportTypeSection` component

New `components/page/uploadData/ReportTypeSection.tsx`:

```tsx
export function ReportTypeSection({ disabled }: { disabled?: boolean }) {
  const { t } = useTranslation();
  const { reports } = useUploadReports();
  if (reports === null || reports.length <= 1) return null;
  return (
    <FlowSection
      title={t("common:farmsUpload:reportType:title")}
      subtitle={t("common:farmsUpload:reportType:subtitle")}
      icon={<AssignmentOutlinedIcon />}
    >
      <Box sx={{ opacity: disabled ? 0.5 : 1 }}>
        <ReportTypeSelect disabled={disabled} />
      </Box>
    </FlowSection>
  );
}
```

The guard line is written verbatim (a test mutates it). The section repeats the select's guard so that it never renders an empty card.

*Why a component:* both pages get it through `FarmsUploadStep`, and the guard lives next to the card it hides. *Rejected:* rendering `FlowSection` inline in `FarmsUploadStep` around `ReportTypeSelect`; it would need the reports there only to hide the card.

### D2. Placement

- `page` variant: `<ReportTypeSection disabled={disabled} />` (verbatim) right before the methods `FlowSection`.
- `picker` no longer contains `ReportTypeSelect`.
- `embedded` variant: `<ReportTypeSelect disabled={disabled} />` as the first child of its column, so it keeps the select above the methods.
- `ReportTypeSelect` drops `sx={{ marginBottom: 2 }}`: the section and the column already space it.

### D3. Texts

| Key | es | en |
|---|---|---|
| `farmsUpload.reportType.title` | ¿Qué tipo de informe quieres generar? | Which type of report do you want to create? |
| `farmsUpload.reportType.subtitle` | Define qué datos pide la plantilla y qué muestra el PDF. | It sets which data the template asks for and what the PDF shows. |

`farmsUpload.reportType.label` («Tipo de informe» / "Report type") stays as the select's label.

### Contract, data, cross-stack

N/A: no API, no stored data, no new `NEXT_PUBLIC_*` variable.

### Signal tracing

N/A: no marker is introduced; the chosen report keeps flowing through `DataContext` as before.

## Hazards (one entry per touched file)

- `apps/web/src/components/page/uploadData/FarmsUploadStep.tsx`: the methods radiogroup is labelled by `methodsTitle` (`:471-474`) and must stay inside its own card; the disabled fade (`:469`) must apply to the select in its new card too; the `embedded` variant must not lose the select.
- `apps/web/src/components/page/uploadData/ReportTypeSelect.tsx`: its guard (`:14`) and tests (`ReportTypeSelect.test.tsx`) stay; only the margin goes.
- `apps/web/src/components/page/uploadData/ReportTypeSection.tsx` (new): an empty `FlowSection` would show a titled card with nothing in it; the guard prevents it. Font sizes come from `FlowSection` (CLAUDE.md type scale).
- `apps/web/src/locales/es/common.json`, `apps/web/src/locales/en/common.json`: `locales.test.ts` fails on a key in one locale only.
- `apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`: renders the `page` variant with an optional `DataContext` (`FarmsUploadStep.test.tsx:103-138`); the new test passes two reports through it.

## Risks / Trade-offs

- [The card appears when the reports arrive, shifting the page] → the reports load with the country, before the upload page in the usual flow; the select had the same shift.

## Migration Plan

None.

## Open Questions

None.
