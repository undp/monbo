import type { TFunction } from "i18next";
import { ParseFarmsRequestError } from "@/api/farms";
import type { UploadReport } from "@/interfaces/UploadReport";
import { AS_TEXT } from "@/utils/asText";
import { localizedText } from "@/utils/localizedText";
import { parseRefusalMessage } from "@/utils/parseRefusalMessage";

interface ParseFailure {
  error: unknown;
  t: TFunction;
  language: string;
  // The report the parse asked for, as the page knows it.
  chosenReport: UploadReport | null;
  refreshUploadReports: () => Promise<UploadReport[] | null>;
}

/**
 * The notice for a failed parse. When the report was retired meanwhile
 * (`unknown_report`), the reports are asked for again so the chosen one falls back
 * to the built-in report, and the notice names both by their names. The loaded
 * files stay: reloading would drop them.
 */
export const parseFailureNotice = async ({
  error,
  t,
  language,
  chosenReport,
  refreshUploadReports,
}: ParseFailure): Promise<string> => {
  const retired =
    error instanceof ParseFarmsRequestError &&
    error.refusal.code === "unknown_report" &&
    chosenReport !== null;
  if (!retired) return parseRefusalMessage(error, t);
  const reports = await refreshUploadReports();
  const fallback = reports?.find((report) => report.builtin);
  if (!fallback) return parseRefusalMessage(error, t);
  return t("common:unknownReportFallback", {
    report: localizedText(chosenReport.name, language),
    fallback: localizedText(fallback.name, language),
    ...AS_TEXT,
  });
};
