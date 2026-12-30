"use client";

import React, { useState } from "react";
import { Box, Button, Divider, ListSubheader, Menu, MenuItem } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { useTranslation } from "react-i18next";
import { FONT_SIZE } from "@/config/typeScale";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import type { BuiltinUploadField, UploadField } from "@/interfaces/UploadField";
import { AS_TEXT } from "@/utils/asText";
import { localizedText } from "@/utils/localizedText";
import { adminLanguage } from "./adminLayerText";
import { endDateAddLock } from "./fieldRules";

interface Props {
  /** The suggested fields the report lacks (`availableBuiltins`). */
  available: BuiltinUploadField[];
  /** The report's fields: the production end date waits for an active start date. */
  fields: UploadField[];
  capReached: boolean;
  /** The per-report cap on custom fields, for the sentence shown at the cap. */
  customFieldsMax: number;
  disabled: boolean;
  onAddBuiltin: (id: BuiltinUploadField["id"]) => void;
  onCreate: () => void;
}

const Reason: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box component="span" sx={{ display: "block", fontSize: FONT_SIZE.sm, color: FLOW_COLORS.muted }}>
    {children}
  </Box>
);

/**
 * The «Agregar campo» button: a menu with the suggested fields the report lacks and
 * «Crear campo nuevo». A disabled item gives no tooltip, so its reason is visible text.
 */
export const AddFieldMenu: React.FC<Props> = ({
  available,
  fields,
  capReached,
  customFieldsMax,
  disabled,
  onAddBuiltin,
  onCreate,
}) => {
  const { t, i18n } = useTranslation();
  const language = adminLanguage(i18n.language);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const pick = (action: () => void) => {
    setAnchor(null);
    action();
  };
  const endLock = endDateAddLock(fields);

  return (
    <>
      <Button
        variant="contained"
        startIcon={<AddIcon />}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        {t("admin:fields:add:button")}
      </Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <ListSubheader>{t("admin:fields:add:suggested")}</ListSubheader>
        {available.length === 0 && (
          <MenuItem disabled>{t("admin:fields:add:none")}</MenuItem>
        )}
        {available.map((field) => {
          const lock = field.id === "productionDateEnd" ? endLock : null;
          return (
            <MenuItem
              key={field.id}
              disabled={!!lock}
              onClick={() => pick(() => onAddBuiltin(field.id))}
            >
              <Box>
                {localizedText(field.label, language)}
                {lock && <Reason>{t(lock)}</Reason>}
              </Box>
            </MenuItem>
          );
        })}
        <Divider />
        <MenuItem disabled={capReached} onClick={() => pick(onCreate)}>
          <Box>
            {t("admin:fields:add:create")}
            {capReached && (
              <Reason>{t("admin:fields:capReached", { max: customFieldsMax, ...AS_TEXT })}</Reason>
            )}
          </Box>
        </MenuItem>
      </Menu>
    </>
  );
};
