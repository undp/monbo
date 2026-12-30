import React from "react";
import { Box } from "@mui/material";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import { useTranslation } from "react-i18next";
import { FlowSection } from "@/components/page/flow/FlowSection";
import { useUploadReports } from "@/hooks/useUploadReports";
import { ReportTypeSelect } from "./ReportTypeSelect";

/**
 * The card of the upload pages that holds the report type select, above the upload
 * methods. Like the select, it shows only where there is a choice, so an empty card
 * never appears.
 */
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
