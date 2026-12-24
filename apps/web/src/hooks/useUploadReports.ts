import { useContext } from "react";
import { DataContext } from "@/context/DataContext";
import type { UploadReport } from "@/interfaces/UploadReport";

/**
 * The selected country's reports (`GET /reports`) and the one chosen for the flow.
 * `reports` is null until they arrive and after a failed fetch; `loading` is true
 * while a country is selected and neither has happened.
 */
export function useUploadReports(): {
  reports: UploadReport[] | null;
  chosen: UploadReport | null;
  choose: (id: string) => void;
  loading: boolean;
  error: boolean;
} {
  const {
    uploadReports,
    uploadReportsError,
    selectedReportId,
    setSelectedReportId,
    selectedCountry,
  } = useContext(DataContext);
  const chosen =
    uploadReports?.find((report) => report.id === selectedReportId) ??
    uploadReports?.find((report) => report.builtin) ??
    null;
  return {
    reports: uploadReports,
    chosen,
    choose: setSelectedReportId,
    loading:
      selectedCountry !== null && uploadReports === null && !uploadReportsError,
    error: uploadReportsError,
  };
}
