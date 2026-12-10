"use client";

import React from "react";
import { Box, Chip, FormControlLabel, FormHelperText, IconButton, Switch } from "@mui/material";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS, STAGE_CARD } from "@/components/page/flow/flowStyles";
import type { UploadField } from "@/interfaces/UploadField";
import { AS_TEXT } from "@/utils/asText";
import { localizedText } from "@/utils/localizedText";
import { DeleteIconButton, EditIconButton } from "./AdminIconButtons";
import { adminLanguage } from "./adminLayerText";
import { FieldLocks, FILE_LOCK } from "./fieldRules";

interface Props {
  field: UploadField;
  index: number;
  count: number;
  locks: FieldLocks;
  /** A write is pending: every control waits for the API's answer. */
  busy: boolean;
  onMove: (delta: -1 | 1) => void;
  onToggleEnabled: (enabled: boolean) => void;
  onToggleRequired: (required: boolean) => void;
  onToggleInReport: (inReport: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** One upload field of the country: what it is, its position and its switches. */
export const FieldRow: React.FC<Props> = ({
  field,
  index,
  count,
  locks,
  busy,
  onMove,
  onToggleEnabled,
  onToggleRequired,
  onToggleInReport,
  onEdit,
  onDelete,
}) => {
  const { t, i18n } = useTranslation();
  const language = adminLanguage(i18n.language);
  const name = localizedText(field.label, language);
  // The page's alert gives the file's reason once: rows only give their own.
  const reasons = [
    ...new Set(
      [locks.enabled, locks.required, locks.inReport, locks.edit].filter(
        (reason): reason is string => !!reason && reason !== FILE_LOCK
      )
    ),
  ];

  const switchControl = (
    checked: boolean,
    lock: string | null,
    onChange: (value: boolean) => void,
    label: string,
    ariaLabel: string
  ) => (
    <FormControlLabel
      sx={{ marginRight: 0 }}
      control={
        <Switch
          checked={checked}
          disabled={!!lock || busy}
          onChange={(_, value) => onChange(value)}
          slotProps={{ input: { "aria-label": ariaLabel } }}
        />
      }
      label={label}
    />
  );

  return (
    <Box
      component="article"
      aria-label={name}
      sx={{
        ...STAGE_CARD,
        padding: { xs: 2, md: "14px 20px" },
        display: "flex",
        flexDirection: "column",
        gap: 1,
        ...(field.enabled ? {} : { backgroundColor: "#fafbfc" }),
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
        <Box sx={{ display: "flex", width: 80, flex: "none" }}>
          {index > 0 ? (
            <IconButton
              size="small"
              disabled={!!locks.move || busy}
              onClick={() => onMove(-1)}
              aria-label={t("admin:fields:row:moveUp", { name, ...AS_TEXT })}
            >
              <ArrowUpwardIcon fontSize="small" />
            </IconButton>
          ) : (
            <Box sx={{ width: 34 }} aria-hidden />
          )}
          {index < count - 1 && (
            <IconButton
              size="small"
              disabled={!!locks.move || busy}
              onClick={() => onMove(1)}
              aria-label={t("admin:fields:row:moveDown", { name, ...AS_TEXT })}
            >
              <ArrowDownwardIcon fontSize="small" />
            </IconButton>
          )}
        </Box>
        <Box sx={{ flex: "1 1 220px", minWidth: 0 }}>
          <Box sx={{ fontSize: 16, fontWeight: 700, color: FLOW_COLORS.ink }}>{name}</Box>
          <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1, marginTop: 0.5 }}>
            {field.kind === "core" && (
              <Chip
                size="small"
                icon={<LockOutlinedIcon />}
                label={t("admin:fields:row:kind:core")}
              />
            )}
            {field.kind === "builtin" && (
              <Chip size="small" label={t("admin:fields:row:kind:builtin")} />
            )}
            {field.kind === "custom" && (
              <>
                <Chip size="small" label={t("admin:fields:row:kind:custom")} />
                <Chip size="small" label={t(`admin:fields:types:${field.type}:name`)} />
                <Box component="span" sx={{ fontSize: 14, color: FLOW_COLORS.muted }}>
                  {t("admin:fields:row:key", { key: field.id, ...AS_TEXT })}
                </Box>
              </>
            )}
          </Box>
        </Box>
        {switchControl(
          field.enabled,
          locks.enabled,
          onToggleEnabled,
          t("admin:fields:row:enabled"),
          t("admin:fields:row:enabledLabel", { name, ...AS_TEXT })
        )}
        {switchControl(
          field.required,
          locks.required,
          onToggleRequired,
          t("admin:fields:row:required"),
          t("admin:fields:row:requiredLabel", { name, ...AS_TEXT })
        )}
        {switchControl(
          field.inReport,
          locks.inReport,
          onToggleInReport,
          t("admin:fields:row:inReport"),
          t("admin:fields:row:inReportLabel", { name, ...AS_TEXT })
        )}
        <Box sx={{ display: "flex", width: 80, flex: "none" }}>
          <EditIconButton name={name} onClick={onEdit} disabled={!!locks.edit || busy} />
          {field.kind === "custom" && (
            <DeleteIconButton name={name} onClick={onDelete} disabled={!!locks.delete || busy} />
          )}
        </Box>
      </Box>
      {reasons.map((reason) => (
        <FormHelperText key={reason} sx={{ margin: 0, fontSize: 14 }}>
          {t(reason)}
        </FormHelperText>
      ))}
    </Box>
  );
};
