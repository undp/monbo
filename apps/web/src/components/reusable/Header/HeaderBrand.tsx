"use client";

import { Box, styled } from "@mui/material";
import Image from "next/image";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { useIsStartPage } from "@/hooks/useIsStartPage";
import { localizedPath } from "@/utils/languageChange";

const UndpLogo = styled(Image)(({ theme }) => ({
  width: "auto",
  height: 32,
  [theme.breakpoints.up("sm")]: { height: 40 },
}));

/** The Monbo logo, which opens the start page, and UNDP's official logo ("PNUD" in Spanish). */
export const HeaderBrand: React.FC = () => {
  const { t, i18n } = useTranslation();
  const startPage = useIsStartPage();

  return (
    <Box
      component={Link}
      href={localizedPath("/", i18n.language)}
      aria-label={t("common:header:logoLabel")}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.75,
        color: "inherit",
        textDecoration: "none",
        flex: "none",
      }}
    >
      <Image
        alt=""
        src={startPage ? "/images/Logo-white.svg" : "/images/Logo.svg"}
        height={32}
        width={113}
        priority
      />
      <Box
        component="span"
        aria-hidden
        sx={{ width: "1px", height: 28, backgroundColor: "currentColor", opacity: 0.2 }}
      />
      <UndpLogo
        alt=""
        aria-hidden
        src={i18n.language === "en" ? "/images/undp-logo-en.png" : "/images/pnud-logo-es.png"}
        height={40}
        width={20}
      />
    </Box>
  );
};
