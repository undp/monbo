import React from "react";
import { MenuItem, TextField } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useUploadReports } from "@/hooks/useUploadReports";

/**
 * The «Tipo de informe» select of the upload step: the country's published reports,
 * with the chosen one's description as helper text. Rendered only where there is a
 * choice, that is, with more than one report. On the upload pages it sits in its own
 * section (`ReportTypeSection`); embedded in another card it comes first in the column.
 */
export function ReportTypeSelect({ disabled }: { disabled?: boolean }) {
  const { t, i18n } = useTranslation();
  const { reports, chosen, choose } = useUploadReports();
  if (reports === null || reports.length <= 1) return null;

  const language = i18n.language === "en" ? "en" : "es";
  const description = chosen?.description[language] ?? "";
  return (
    <TextField
      select
      fullWidth
      size="small"
      label={t("common:farmsUpload:reportType:label")}
      value={chosen?.id ?? ""}
      disabled={disabled}
      onChange={(event) => choose(event.target.value)}
      helperText={description || undefined}
    >
      {reports.map((report) => (
        <MenuItem key={report.id} value={report.id}>
          {report.name[language]}
        </MenuItem>
      ))}
    </TextField>
  );
}
