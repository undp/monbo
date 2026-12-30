import { FARMS_IMPORT_URL, FARMS_PARSER_URL } from "@/config/env";
import {
  FarmData,
  ImportedFile,
  ImportIssue,
  ParseRefusal,
} from "@/interfaces/Farm";
import { UsageModule, usageHeaders } from "@/utils/usageSession";

// The spreadsheet's rows as read: the API validates them against InputFarmData and
// reports each problem, so they aren't typed as InputFarmData here.
// `usage` is the context of the upload's usage event: the selected country and the
// page that sent it. `report` is the id of the report the farms are validated against
// (the API uses EUDR when it is null).
/** `POST /farms/parse` refused the farms; `refusal` says why, by code. */
export class ParseFarmsRequestError extends Error {
  constructor(readonly refusal: ParseRefusal) {
    super(refusal.message);
  }
}

export const isParseRefusal = (value: unknown): value is ParseRefusal =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as ParseRefusal).code === "string" &&
  typeof (value as ParseRefusal).message === "string" &&
  typeof (value as ParseRefusal).params === "object" &&
  (value as ParseRefusal).params !== null;

export const generateFarmsData = async (
  data: Record<string, unknown>[],
  locale: string | undefined,
  usage: { country: string | null; module: UsageModule },
  report: string | null
): Promise<FarmData[]> => {
  const params = new URLSearchParams();
  if (locale) params.set("locale", locale);
  if (report) params.set("report", report);
  const query = params.toString();
  const url = `${FARMS_PARSER_URL}${query ? `?${query}` : ""}`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...usageHeaders(usage.country, usage.module),
    },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const detail = await response
      .json()
      .then((json) => json?.detail)
      .catch(() => null);
    if (isParseRefusal(detail)) throw new ParseFarmsRequestError(detail);
    throw new Error("Error on parse farms");
  }

  return response.json();
};

/** The API rejected a geo file as a whole; `issue` says why, by code. */
export class GeoImportRequestError extends Error {
  constructor(readonly issue: ImportIssue) {
    super(issue.message);
  }
}

const isImportIssue = (value: unknown): value is ImportIssue =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as ImportIssue).code === "string" &&
  typeof (value as ImportIssue).message === "string";

// Reads a GeoJSON, KML, KMZ or zipped Shapefile: one feature per farm, with its
// attributes and its geometry as WKT.
export const importGeoFile = async (file: File): Promise<ImportedFile> => {
  const body = new FormData();
  body.append("file", file);
  const response = await fetch(FARMS_IMPORT_URL, { method: "POST", body });
  if (!response.ok) {
    const detail = await response
      .json()
      .then((json) => json?.detail)
      .catch(() => null);
    if (isImportIssue(detail)) throw new GeoImportRequestError(detail);
    throw new Error("Error on import geo file");
  }

  return response.json();
};
