"use client";

import React from "react";
import { Alert } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { FarmRow } from "@/interfaces/FarmRow";
import type { UploadField } from "@/interfaces/UploadField";
import { AS_TEXT } from "@/utils/asText";
import { eudrGaps } from "@/utils/uploadFields";

interface EudrGapsBannerProps {
  rows: readonly FarmRow[];
  fields: readonly UploadField[] | null;
}

export const EudrGapsBanner = ({ rows, fields }: EudrGapsBannerProps) => {
  const { t, i18n } = useTranslation();
  const { farms, gaps } = eudrGaps(rows, fields);
  if (farms === 0) return null;

  const language = i18n.language === "en" ? "en" : "es";
  const names = gaps
    .map((gap) => `${gap.field.label[language]} (${gap.farms})`)
    .join(", ");

  return (
    <Alert severity="warning" role="status">
      {t("common:farmsUpload:eudrGaps:summary", {
        count: farms,
        fields: names,
        ...AS_TEXT,
      })}{" "}
      {t("common:farmsUpload:eudrGaps:hint")}
    </Alert>
  );
};
