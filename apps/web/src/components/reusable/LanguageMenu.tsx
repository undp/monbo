"use client";

import { Menu, MenuItem, Button } from "@mui/material";
import { useState } from "react";
import LanguageIcon from "@mui/icons-material/Language";
import { useTranslation } from "react-i18next";
import { LANGUAGES, useChangeLanguage } from "@/hooks/useChangeLanguage";

export const LanguageMenu: React.FC = ({}) => {
  const { t } = useTranslation();
  const { currentLocale, changeLanguage } = useChangeLanguage();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const handleOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };
  const handleClose = () => {
    setAnchorEl(null);
  };

  const open = Boolean(anchorEl);

  const pick = (locale: string) => {
    changeLanguage(locale);
    handleClose();
  };

  return (
    <>
      <Button
        aria-label={t("common:language:select")}
        aria-haspopup="menu"
        aria-expanded={open}
        startIcon={<LanguageIcon />}
        sx={{
          color: "inherit",
          minWidth: 0,
          display: { xs: "none", sm: "inline-flex" },
        }}
        onClick={handleOpen}
      >
        {currentLocale.toUpperCase()}
      </Button>
      <Menu
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        {LANGUAGES.map(({ name, locale }) => (
          <MenuItem
            key={locale}
            lang={locale}
            selected={locale === currentLocale}
            onClick={() => pick(locale)}
          >
            {t(name)}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};
