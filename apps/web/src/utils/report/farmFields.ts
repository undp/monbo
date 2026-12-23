import type { FarmData } from "@/interfaces/Farm";
import type { CustomUploadField, UploadField } from "@/interfaces/UploadField";
import { formatReportDate } from "../dates";
import { getHeaderKey } from "../templateHeaders";
import { localizedText } from "../localizedText";
import { formatDeclaredNumber } from "../numbers";

interface PlannedField {
  inReport: boolean;
  /** The country's own label, or null to print the report's own name. */
  label: string | null;
}

/** What the report prints of the country's upload fields. */
export interface ReportFieldPlan {
  region: PlannedField;
  association: PlannedField;
  documents: { inReport: true };
  cropType: { inReport: boolean };
  production: { inReport: boolean };
  productionDate: { inReport: boolean };
  productionDateEnd: { inReport: boolean };
  /** The custom fields in the report, in the configuration's order. */
  custom: CustomUploadField[];
}

export type CustomFieldValue =
  | { kind: "text"; text: string }
  | { kind: "link"; url: string };

const isPresent = (value: string | number | null | undefined) =>
  value !== undefined && value !== null && String(value).trim() !== "";

// The API's default labels are the template's headers: a label that maps back to
// the field's own column is not the country's, and the report keeps its own name.
const ownLabel = (
  field: UploadField | undefined,
  column: string,
  language: string
): string | null => {
  if (!field) return null;
  const label = localizedText(field.label, language);
  return getHeaderKey(label) === column ? null : label;
};

const findField = (fields: UploadField[], id: string) =>
  fields.find((candidate) => candidate.id === id);

// The API never omits a builtin: a missing one counts as in the report.
const inReport = (field: UploadField | undefined) =>
  field ? field.enabled && field.inReport : true;

const builtinPlan = (
  fields: UploadField[],
  id: string,
  language: string
): PlannedField => {
  const field = findField(fields, id);
  return { inReport: inReport(field), label: ownLabel(field, id, language) };
};

export const reportFieldPlan = (
  fields: UploadField[] | null | undefined,
  language: string
): ReportFieldPlan => {
  if (!fields)
    return {
      region: { inReport: true, label: null },
      association: { inReport: true, label: null },
      documents: { inReport: true },
      cropType: { inReport: true },
      production: { inReport: true },
      productionDate: { inReport: true },
      productionDateEnd: { inReport: true },
      custom: [],
    };
  return {
    region: builtinPlan(fields, "region", language),
    association: builtinPlan(fields, "association", language),
    documents: { inReport: true },
    cropType: { inReport: inReport(findField(fields, "cropType")) },
    production: { inReport: inReport(findField(fields, "production")) },
    productionDate: { inReport: inReport(findField(fields, "productionDate")) },
    productionDateEnd: {
      inReport: inReport(findField(fields, "productionDateEnd")),
    },
    custom: fields.filter(
      (field): field is CustomUploadField =>
        field.kind === "custom" && field.enabled && field.inReport
    ),
  };
};

/** The period as the report prints it: null when there is none to print. */
export const printedPeriod = (
  farm: FarmData,
  plan: ReportFieldPlan
): { start: string; end: string } | null => {
  if (!farm.productionPeriod || !plan.productionDate.inReport) return null;
  const { start, end } = farm.productionPeriod;
  return plan.productionDateEnd.inReport ? { start, end } : { start, end: start };
};

/**
 * The day the coverage is compared with: the farm's real production end, printed or
 * not. Null when the farm has no period or the production date is out of the report.
 */
export const productionCoverageEnd = (
  farm: FarmData,
  plan: ReportFieldPlan
): string | null =>
  farm.productionPeriod && plan.productionDate.inReport
    ? farm.productionPeriod.end
    : null;

const formatValue = (
  field: CustomUploadField,
  value: string | number,
  language: string
): CustomFieldValue => {
  if (field.type === "link") return { kind: "link", url: String(value) };
  if (field.type === "number")
    return {
      kind: "text",
      text:
        typeof value === "number"
          ? formatDeclaredNumber(value, language)
          : String(value),
    };
  if (field.type === "date")
    return {
      kind: "text",
      text: formatReportDate(String(value), language),
    };
  return { kind: "text", text: String(value) };
};

/** The farm's values of the custom fields in the report: an empty one is left out. */
export const customFieldValues = (
  farm: FarmData,
  plan: ReportFieldPlan,
  language: string
): { field: CustomUploadField; label: string; value: CustomFieldValue }[] =>
  plan.custom
    .map((field) => ({
      field,
      label: localizedText(field.label, language),
      value: farm.attributes[field.id],
    }))
    .filter(({ value }) => isPresent(value))
    .map(({ field, label, value }) => ({
      field,
      label,
      value: formatValue(field, value, language),
    }));
