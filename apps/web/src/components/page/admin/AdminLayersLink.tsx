"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Box, Button } from "@mui/material";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { BaseModal } from "@/components/reusable/BaseModal";
import { localizedPath } from "@/utils/languageChange";

interface Props {
  /** The page has edits that leaving would lose: ask before going. */
  confirmLeave?: boolean;
}

const LAYERS_PATH = "/admin/layers";

/** A link to the layers page that, with unsaved edits, asks before leaving. */
export const AdminLayersLink: React.FC<Props> = ({ confirmLeave = false }) => {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const descriptionId = useId();
  const [asking, setAsking] = useState(false);
  const href = localizedPath(LAYERS_PATH, i18n.language);

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    const newTab = event.metaKey || event.ctrlKey || event.shiftKey;
    if (!confirmLeave || newTab) return;
    event.preventDefault();
    setAsking(true);
  };

  return (
    <>
      <Box
        component={Link}
        href={href}
        onClick={handleClick}
        sx={{
          fontSize: 14,
          fontWeight: 600,
          color: FLOW_COLORS.blue,
          textDecoration: "none",
          "&:hover": { textDecoration: "underline" },
        }}
      >
        {t("admin:categories:locks:goToLayers")}
      </Box>
      <BaseModal
        isOpen={asking}
        handleClose={() => setAsking(false)}
        title={t("admin:categories:leave:title")}
        describedById={descriptionId}
        maxWidth="sm"
        actions={
          <>
            <Button type="button" autoFocus onClick={() => setAsking(false)}>
              {t("admin:categories:leave:stay")}
            </Button>
            <Button
              type="button"
              variant="contained"
              onClick={() => {
                setAsking(false);
                router.push(href);
              }}
            >
              {t("admin:categories:leave:leave")}
            </Button>
          </>
        }
      >
        <Box
          component="p"
          id={descriptionId}
          sx={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: FLOW_COLORS.ink2 }}
        >
          {t("admin:categories:leave:description")}
        </Box>
      </BaseModal>
    </>
  );
};
