import React from "react";
import { useTranslation } from "react-i18next";
import { Box } from "@mui/material";
import { FONT_SIZE } from "@/config/typeScale";
import { MONBO_COLORS } from "@/config/colors";

/** The "EUDR" mark of a field the due diligence needs, as the template's headers. */
export const EudrMark: React.FC = () => {
  const { t } = useTranslation();
  return (
    <>
      {" "}
      <Box
        component="span"
        sx={{
          marginLeft: "2px",
          padding: "0 6px",
          borderRadius: "4px",
          fontSize: FONT_SIZE.xs,
          fontWeight: 700,
          color: MONBO_COLORS.onLeafLight,
          backgroundColor: MONBO_COLORS.leafLight,
          verticalAlign: "middle",
        }}
      >
        {t("common:eudrMark")}
      </Box>
    </>
  );
};
