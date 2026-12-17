import React from "react";
import { pdf } from "@react-pdf/renderer";
import { registerReportFonts } from "@/utils/report";
import { UsageReportDocument, type UsageReportPdfProps } from "./usageReportPdf";

export const renderUsageReportPdf = (props: UsageReportPdfProps): Promise<Blob> => {
  registerReportFonts();
  return pdf(React.createElement(UsageReportDocument, props)).toBlob();
};
