"use client";

import React from "react";
import { IconButton, Tooltip } from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import { useTranslation } from "react-i18next";
import { AS_TEXT } from "@/utils/asText";

interface Props {
  /** The item's name: the accessible name and the tooltip say the action and it. */
  name: string;
  onClick: () => void;
  disabled?: boolean;
}

const ActionIconButton: React.FC<Props & { labelKey: string; icon: React.ReactNode }> = ({
  name,
  onClick,
  disabled,
  labelKey,
  icon,
}) => {
  const { t } = useTranslation();
  const label = t(labelKey, { name, ...AS_TEXT });
  return (
    <Tooltip title={label}>
      {/* The span keeps the tooltip working on a disabled button. */}
      <span>
        <IconButton size="small" onClick={onClick} disabled={disabled} aria-label={label}>
          {icon}
        </IconButton>
      </span>
    </Tooltip>
  );
};

/** The pencil that opens an admin row's edit form. */
export const EditIconButton: React.FC<Props> = (props) => (
  <ActionIconButton {...props} labelKey="admin:actions:edit" icon={<EditOutlinedIcon fontSize="small" />} />
);

/** The trash that opens an admin row's delete confirmation. */
export const DeleteIconButton: React.FC<Props> = (props) => (
  <ActionIconButton {...props} labelKey="admin:actions:delete" icon={<DeleteOutlineIcon fontSize="small" />} />
);
