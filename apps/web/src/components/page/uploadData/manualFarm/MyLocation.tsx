"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button } from "@mui/material";
import MyLocationIcon from "@mui/icons-material/MyLocation";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { FONT_SIZE } from "@/config/typeScale";
import { formatAccuracy } from "@/utils/numbers";
import { SECONDARY_BUTTON } from "./manualFarmStyles";
import { MyLocationState } from "./useMyLocation";

/** Over the map's top right corner, where it has no control. */
export const MyLocationButton: React.FC<{
  state: MyLocationState;
  onClick: () => void;
}> = ({ state, onClick }) => {
  const { t } = useTranslation();
  const locating = state.status === "locating";
  return (
    <Button
      onClick={locating ? undefined : onClick}
      // Not `disabled`, which would take the focus away from the pressed button
      aria-disabled={locating}
      startIcon={<MyLocationIcon aria-hidden />}
      sx={{
        ...SECONDARY_BUTTON,
        position: "absolute",
        top: 10,
        right: 10,
        zIndex: 1,
        fontSize: FONT_SIZE.sm,
        padding: "6px 12px",
        '&[aria-disabled="true"], &[aria-disabled="true"]:hover': {
          backgroundColor: FLOW_COLORS.white,
          borderColor: FLOW_COLORS.fieldLine,
          color: FLOW_COLORS.muted,
          cursor: "default",
        },
      }}
    >
      {t("manualFarm:myLocation:button")}
    </Button>
  );
};

/**
 * Under the map, so the map doesn't move. The status container is always in the page,
 * so a screen reader announces each change.
 */
export const MyLocationNotice: React.FC<{ state: MyLocationState }> = ({
  state,
}) => {
  const { t, i18n } = useTranslation();
  return (
    <>
      <Box
        role="status"
        sx={{
          fontSize: FONT_SIZE.sm,
          lineHeight: 1.5,
          color: FLOW_COLORS.ink2,
          // Empty, it takes no place in the column's gap
          "&:empty": { position: "absolute" },
        }}
      >
        {state.status === "locating" && t("manualFarm:myLocation:locating")}
        {state.status === "found" &&
          t("manualFarm:myLocation:found", {
            accuracy: formatAccuracy(state.location.accuracy, i18n.language),
          })}
      </Box>
      {state.status === "failed" && (
        <Alert severity="warning" sx={{ borderRadius: "10px" }}>
          {t(`manualFarm:myLocation:${state.reason}`)}
        </Alert>
      )}
    </>
  );
};
