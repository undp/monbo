"use client";

import React, { useContext, useState } from "react";
import { Button } from "@mui/material";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import { useTranslation } from "react-i18next";
import { ActionModal } from "@/components/reusable/Modals/ActionModal";
import { DataContext } from "@/context/DataContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import { useRemoveFarm } from "@/hooks/useRemoveFarm";
import { commentOf } from "@/utils/resultComments";

interface Props {
  farmId: string;
  /** Called once the farm is removed, so the review that showed it can close. */
  onRemoved: () => void;
}

/** "Quitar" for the farm a review modal shows, with its confirmation. */
export const RemoveFarmButton: React.FC<Props> = ({ farmId, onRemoved }) => {
  const { t } = useTranslation();
  const { openSnackbar } = useContext(SnackbarContext);
  const { resultComments } = useContext(DataContext);
  const removeFarm = useRemoveFarm();
  const [asking, setAsking] = useState(false);
  const id = { id: farmId, interpolation: { escapeValue: false } };

  const confirm = () => {
    setAsking(false);
    removeFarm(farmId);
    openSnackbar({ message: t("polygonValidation:removeFarm:done", id), type: "info" });
    onRemoved();
  };

  return (
    <>
      <Button
        variant="outlined"
        color="error"
        startIcon={<DeleteOutlineRoundedIcon />}
        aria-label={t("polygonValidation:removeFarm:buttonFor", id)}
        onClick={() => setAsking(true)}
      >
        {t("polygonValidation:removeFarm:button")}
      </Button>
      <ActionModal
        isOpen={asking}
        handleClose={() => setAsking(false)}
        title={t("polygonValidation:removeFarm:title", id)}
        description={
          commentOf(resultComments, farmId)
            ? `${t("polygonValidation:removeFarm:description")} ${t(
                "polygonValidation:removeFarm:commentDiscarded"
              )}`
            : t("polygonValidation:removeFarm:description")
        }
        maxWidth="xs"
        tone="bad"
        actions={[
          { title: t("common:cancel"), handler: () => setAsking(false), variant: "text" },
          {
            title: t("polygonValidation:removeFarm:confirm"),
            handler: confirm,
            variant: "contained",
            color: "error",
          },
        ]}
      />
    </>
  );
};
