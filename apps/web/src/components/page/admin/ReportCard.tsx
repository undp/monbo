"use client";

import React, { useId } from "react";
import { Box, Button, Chip, FormHelperText, Switch, Tooltip } from "@mui/material";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS, STAGE_CARD } from "@/components/page/flow/flowStyles";
import type { AdminReport } from "@/interfaces/UploadReport";
import { AS_TEXT } from "@/utils/asText";
import { localizedPath } from "@/utils/languageChange";
import { localizedText } from "@/utils/localizedText";
import { DeleteIconButton, EditIconButton } from "./AdminIconButtons";
import { adminLanguage } from "./adminLayerText";

interface Props {
  report: AdminReport;
  /** Whether the reports can be written (the file is readable and valid). */
  editable: boolean;
  /** A write on this report is pending. */
  updating: boolean;
  onPublish: (enabled: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}

/**
 * One report type of the country: its texts and chips, how many fields it asks
 * for, and its editor link, pencil, publish switch and trash.
 */
export const ReportCard: React.FC<Props> = ({
  report,
  editable,
  updating,
  onPublish,
  onEdit,
  onDelete,
}) => {
  const { t, i18n } = useTranslation();
  const language = adminLanguage(i18n.language);
  const reasonId = useId();
  const name = localizedText(report.name, language);
  const description = localizedText(report.description, language);
  const fieldCount = report.fields.filter((field) => field.enabled).length;
  const reason = t("admin:reports:locks:builtin");
  const lockedSwitch = report.builtin;
  const publishSwitch = (
    <Switch
      checked={report.enabled}
      disabled={!editable || lockedSwitch || updating}
      onChange={(_, checked) => onPublish(checked)}
      slotProps={{
        input: {
          "aria-label": t("admin:reports:publishLabel", { name, ...AS_TEXT }),
          "aria-describedby": lockedSwitch ? reasonId : undefined,
        },
      }}
    />
  );

  return (
    <Box
      component="article"
      aria-label={name}
      sx={{
        ...STAGE_CARD,
        padding: { xs: 2, md: "22px 24px" },
        display: "flex",
        flexDirection: "column",
        gap: 1.5,
        ...(report.enabled ? {} : { backgroundColor: "#fafbfc" }),
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
        <Box
          component="h2"
          sx={{ margin: 0, fontSize: 20, fontWeight: 700, color: FLOW_COLORS.ink }}
        >
          {name}
        </Box>
        {report.builtin && <Chip size="small" label={t("admin:reports:builtinChip")} />}
        <Chip
          size="small"
          label={t(report.enabled ? "admin:reports:published" : "admin:reports:unpublished")}
          sx={
            report.enabled
              ? { color: FLOW_COLORS.ok, backgroundColor: FLOW_COLORS.okBackground }
              : undefined
          }
        />
      </Box>
      {description && (
        <Box component="p" sx={{ margin: 0, fontSize: 14, color: FLOW_COLORS.ink }}>
          {description}
        </Box>
      )}
      <Box
        sx={{
          paddingTop: 1.5,
          borderTop: `1px solid ${FLOW_COLORS.line}`,
          display: "flex",
          alignItems: "center",
          gap: { xs: 1, md: 2 },
          flexWrap: "wrap",
        }}
      >
        <Box
          component="span"
          sx={{ flex: "1 1 160px", fontSize: 14, color: FLOW_COLORS.ink2, minWidth: 0 }}
        >
          {t("admin:reports:count", { count: fieldCount })}
        </Box>
        <Button
          component={Link}
          href={localizedPath(`/admin/reports/${report.id}`, i18n.language)}
          variant="outlined"
          size="small"
        >
          {t("admin:reports:editFields")}
        </Button>
        <EditIconButton name={name} onClick={onEdit} disabled={!editable} />
        {lockedSwitch ? (
          <Tooltip title={reason}>
            {/* The span keeps the tooltip working on a disabled switch. */}
            <span>{publishSwitch}</span>
          </Tooltip>
        ) : (
          publishSwitch
        )}
        {!report.builtin && (
          <DeleteIconButton
            name={name}
            onClick={onDelete}
            disabled={!editable || updating}
          />
        )}
        {lockedSwitch && (
          <FormHelperText id={reasonId} sx={{ width: "100%", margin: 0 }}>
            {reason}
          </FormHelperText>
        )}
      </Box>
    </Box>
  );
};
