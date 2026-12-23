"use client";

import React, { useId } from "react";
import { Box, Chip, FormControlLabel, IconButton, Switch, Tooltip } from "@mui/material";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS, STAGE_CARD } from "@/components/page/flow/flowStyles";
import type { UploadField } from "@/interfaces/UploadField";
import { AS_TEXT } from "@/utils/asText";
import { localizedText } from "@/utils/localizedText";
import { DeleteIconButton, EditIconButton } from "./AdminIconButtons";
import { adminLanguage } from "./adminLayerText";
import { FieldLocks } from "./fieldRules";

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
  onToggleEudr: (eudr: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}

interface SwitchProps {
  checked: boolean;
  /** Why the switch is off-limits: its tooltip and its accessible description. */
  lock: string | null;
  busy: boolean;
  onChange: (value: boolean) => void;
  label: string;
  ariaLabel: string;
}

const FieldSwitch: React.FC<SwitchProps> = ({ checked, lock, busy, onChange, label, ariaLabel }) => {
  const { t } = useTranslation();
  const reasonId = useId();
  const control = (
    <FormControlLabel
      sx={{ marginRight: 0 }}
      control={
        <Switch
          checked={checked}
          disabled={!!lock || busy}
          onChange={(_, value) => onChange(value)}
          slotProps={{
            input: {
              "aria-label": ariaLabel,
              "aria-describedby": lock ? reasonId : undefined,
            },
          }}
        />
      }
      label={label}
    />
  );
  if (!lock) return control;
  return (
    <Tooltip title={t(lock)}>
      {/* The span keeps the tooltip working on a disabled switch. */}
      <span>
        {control}
        <span id={reasonId} hidden>
          {t(lock)}
        </span>
      </span>
    </Tooltip>
  );
};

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
  onToggleEudr,
  onEdit,
  onDelete,
}) => {
  const { t, i18n } = useTranslation();
  const language = adminLanguage(i18n.language);
  const name = localizedText(field.label, language);
  const fixed = field.kind === "core";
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
            {!field.enabled && (
              <Chip
                size="small"
                icon={<WarningAmberRoundedIcon />}
                label={t("admin:fields:row:disabled")}
                sx={{
                  color: FLOW_COLORS.bad,
                  backgroundColor: FLOW_COLORS.badBackground,
                  "& .MuiChip-icon": { color: FLOW_COLORS.bad },
                }}
              />
            )}
          </Box>
        </Box>
        {fixed ? (
          <Box component="span" sx={{ fontSize: 14, color: FLOW_COLORS.muted }}>
            {[
              t("admin:fields:row:alwaysEnabled"),
              field.required ? t("admin:fields:row:required") : t("admin:fields:row:optional"),
              field.inReport ? t("admin:fields:row:inReport") : null,
              field.eudr ? t("admin:fields:row:eudr") : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Box>
        ) : (
          <>
            <FieldSwitch
              checked={field.enabled}
              lock={locks.enabled}
              busy={busy}
              onChange={onToggleEnabled}
              label={t("admin:fields:row:enabled")}
              ariaLabel={t("admin:fields:row:enabledLabel", { name, ...AS_TEXT })}
            />
            <FieldSwitch
              checked={field.required}
              lock={locks.required}
              busy={busy}
              onChange={onToggleRequired}
              label={t("admin:fields:row:required")}
              ariaLabel={t("admin:fields:row:requiredLabel", { name, ...AS_TEXT })}
            />
            <FieldSwitch
              checked={field.inReport}
              lock={locks.inReport}
              busy={busy}
              onChange={onToggleInReport}
              label={t("admin:fields:row:inReport")}
              ariaLabel={t("admin:fields:row:inReportLabel", { name, ...AS_TEXT })}
            />
            <FieldSwitch
              checked={field.eudr}
              lock={locks.eudr}
              busy={busy}
              onChange={onToggleEudr}
              label={t("admin:fields:row:eudr")}
              ariaLabel={t("admin:fields:row:eudrLabel", { name, ...AS_TEXT })}
            />
          </>
        )}
        <Box sx={{ display: "flex", width: 80, flex: "none" }}>
          <EditIconButton
            name={name}
            onClick={onEdit}
            disabled={!!locks.edit || busy}
            disabledReason={locks.edit ? t(locks.edit) : undefined}
          />
          {field.kind === "custom" && (
            <DeleteIconButton name={name} onClick={onDelete} disabled={!!locks.delete || busy} />
          )}
        </Box>
      </Box>
    </Box>
  );
};
