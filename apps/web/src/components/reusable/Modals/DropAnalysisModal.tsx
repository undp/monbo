"use client";

import { useTranslation } from "react-i18next";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { ActionModal } from "./ActionModal";

interface DropAnalysisModalProps {
  open: boolean;
  description: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const DropAnalysisModal: React.FC<DropAnalysisModalProps> = ({
  open,
  description,
  onConfirm,
  onCancel,
}) => {
  const { t } = useTranslation();

  return (
    <ActionModal
      maxWidth="sm"
      icon={<WarningAmberRoundedIcon />}
      tone="warn"
      isOpen={open}
      handleClose={onCancel}
      title={t("common:dropAnalysis:title")}
      description={description}
      actions={[
        {
          title: t("common:dropAnalysis:cancel"),
          handler: onCancel,
          variant: "outlined",
        },
        {
          title: t("common:dropAnalysis:confirm"),
          handler: onConfirm,
          variant: "contained",
          color: "error",
        },
      ]}
    />
  );
};
