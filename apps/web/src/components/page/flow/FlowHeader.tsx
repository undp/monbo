"use client";

import { Box } from "@mui/material";
import LockOpenOutlinedIcon from "@mui/icons-material/LockOpenOutlined";
import { useTranslation } from "react-i18next";
import { DevEnvWarning } from "@/components/reusable/DevEnvWarning";
import { SHOW_TESTING_ENVIRONMENT_WARNING } from "@/config/env";
import { FOCUS_RING_ON_DARK } from "@/config/focusRing";
import { FlowStepper } from "./FlowStepper";
import {
  FLOW_COLORS,
  FLOW_CONTENT_MAX_WIDTH,
  flowHeaderBackground,
} from "./flowStyles";

/**
 * The band above every stage page: the free-use note and
 * the stepper, over the forest image.
 */
export const FlowHeader: React.FC = () => {
  const { t } = useTranslation();

  return (
    <Box
      component="section"
      sx={{
        color: FLOW_COLORS.white,
        ...FOCUS_RING_ON_DARK,
        background: flowHeaderBackground,
        paddingTop: { xs: 2, md: 2.75 },
        paddingBottom: { xs: 2.5, md: 3.25 },
        paddingX: { xs: 2, md: 3 },
      }}
    >
      <Box sx={{ maxWidth: FLOW_CONTENT_MAX_WIDTH, marginX: "auto" }}>
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            columnGap: 1.25,
            rowGap: 1,
            fontSize: 14,
            marginBottom: 2,
          }}
        >
          {SHOW_TESTING_ENVIRONMENT_WARNING && <DevEnvWarning />}
          <Box
            sx={{
              marginLeft: { md: "auto" },
              display: "flex",
              alignItems: "center",
              gap: 0.75,
            }}
          >
            <LockOpenOutlinedIcon sx={{ fontSize: 16 }} aria-hidden />
            {t("flow:header.freeNote")}
          </Box>
        </Box>
        <FlowStepper />
      </Box>
    </Box>
  );
};
