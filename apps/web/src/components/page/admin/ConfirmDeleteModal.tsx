"use client";

import React, { useId, useRef } from "react";
import { Box, Button, CircularProgress } from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { BaseModal } from "@/components/reusable/BaseModal";

interface Props {
  open: boolean;
  /** Names what is deleted, e.g. «¿Eliminar el campo Certificación RFA?». */
  title: string;
  /** What deleting it does; it also describes the dialog for screen readers. */
  description: string;
  /** Extra content under the description, e.g. the layers that use a category. */
  children?: React.ReactNode;
  /** The DELETE is in flight: nothing can be chosen or closed. */
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * The confirmation before the admin deletes something, shared by the fields,
 * categories and layers pages. It never calls the API: `onConfirm` does.
 */
export const ConfirmDeleteModal: React.FC<Props> = ({
  open,
  title: openTitle,
  description: openDescription,
  children: openChildren,
  pending,
  onCancel,
  onConfirm,
}) => {
  const { t } = useTranslation();
  const descriptionId = useId();
  // MUI keeps the dialog mounted while it fades out, and the page has already cleared
  // what it was deleting by then: keep showing what was last shown while open.
  const lastShown = useRef({ title: openTitle, description: openDescription, children: openChildren });
  if (open) {
    lastShown.current = { title: openTitle, description: openDescription, children: openChildren };
  }
  const { title, description, children } = lastShown.current;

  const handleClose = () => {
    if (pending) return;
    onCancel();
  };

  return (
    <BaseModal
      isOpen={open}
      handleClose={handleClose}
      title={title}
      describedById={descriptionId}
      icon={<DeleteOutlineIcon />}
      tone="bad"
      maxWidth="sm"
      actions={
        <>
          <Button autoFocus onClick={handleClose} disabled={pending}>
            {t("admin:deleteModal:cancel")}
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={onConfirm}
            disabled={pending}
            startIcon={pending ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {t("admin:deleteModal:confirm")}
          </Button>
        </>
      }
    >
      <Box
        component="p"
        id={descriptionId}
        sx={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: FLOW_COLORS.ink2 }}
      >
        {description}
      </Box>
      {children}
    </BaseModal>
  );
};
