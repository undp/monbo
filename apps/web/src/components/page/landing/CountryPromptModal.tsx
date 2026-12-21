"use client";

import { useContext, useEffect, useId, useRef, useState } from "react";
import { Box, Button, Skeleton, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";
import { BaseModal } from "@/components/reusable/BaseModal";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { FONT_SIZE } from "@/config/typeScale";
import { DataContext, type CountryPromptResume } from "@/context/DataContext";
import type { AvailableCountry } from "@/hooks/useAvailableCountries";
import { useCountryFileDownload } from "@/hooks/useCountryFileDownload";
import type { CountryFile } from "@/utils/countryFiles";
import { localizedPath } from "@/utils/languageChange";
import { CountryPill } from "./CountryPill";

interface CountryPromptModalProps {
  countries: AvailableCountry[];
  loading: boolean;
  error: boolean;
  requestCountryChange: (code: string, options?: { navigateTo?: string }) => void;
}

type PendingDownload = { country: string };

/**
 * The start page's "choose your country first" prompt: it lists the countries, marks
 * one without choosing it, and on "Continue" sets the country and resumes what opened
 * it (a page to open, or a file to download once the country's fields arrive).
 * Closing any other way only closes it.
 */
export const CountryPromptModal: React.FC<CountryPromptModalProps> = ({
  countries,
  loading,
  error,
  requestCountryChange,
}) => {
  const { t, i18n } = useTranslation();
  const colors = useTheme().palette.landing;
  const labelId = useId();
  const descriptionId = useId();
  const { selectedCountry, countryPrompt, setCountryPrompt } = useContext(DataContext);
  const [marked, setMarked] = useState<string | null>(null);
  const pendingRef = useRef<PendingDownload | null>(null);
  const [pendingFile, setPendingFile] = useState<CountryFile>("template");
  const { status, download } = useCountryFileDownload(pendingFile);

  useEffect(() => {
    const pending = pendingRef.current;
    if (!pending) return;
    if (selectedCountry !== pending.country || status === "unavailable") {
      pendingRef.current = null;
    } else if (status === "ready") {
      pendingRef.current = null;
      void download();
    }
  }, [selectedCountry, status, download]);

  const handleClose = () => {
    setCountryPrompt(null);
    setMarked(null);
  };

  const handleContinue = (resume: CountryPromptResume, country: string) => {
    handleClose();
    if (resume.type === "navigate") {
      requestCountryChange(country, {
        navigateTo: localizedPath(resume.path, i18n.language),
      });
      return;
    }
    requestCountryChange(country);
    pendingRef.current = { country };
    setPendingFile(resume.file);
  };

  const markedName = countries.find(({ code }) => code === marked)?.name;
  const message = error
    ? t("home:landing:loadError")
    : !loading && countries.length === 0
      ? t("home:landing:noCountries")
      : null;

  return (
    <BaseModal
      isOpen={countryPrompt !== null && !selectedCountry}
      maxWidth="xs"
      title={t("home:landing:countryPrompt:title")}
      describedById={descriptionId}
      handleClose={handleClose}
      actions={
        <>
          <Button variant="outlined" onClick={handleClose}>
            {t("home:landing:countryPrompt:cancel")}
          </Button>
          <Button
            variant="contained"
            disabled={!marked}
            onClick={() => marked && countryPrompt && handleContinue(countryPrompt, marked)}
          >
            {markedName
              ? t("home:landing:countryPrompt:continueIn", { country: markedName })
              : t("home:landing:countryPrompt:continue")}
          </Button>
        </>
      }
    >
      <Box
        component="p"
        id={descriptionId}
        sx={{ margin: 0, fontSize: FONT_SIZE.sm, lineHeight: 1.55, color: FLOW_COLORS.ink2 }}
      >
        {t("home:landing:countryPrompt:description")}
      </Box>
      <Box
        component="span"
        id={labelId}
        sx={{
          display: "block",
          marginTop: 2.5,
          marginBottom: 1.25,
          fontSize: FONT_SIZE.xs,
          fontWeight: 700,
          letterSpacing: ".14em",
          textTransform: "uppercase",
          color: colors.muted,
        }}
      >
        {t("home:landing:where")}
      </Box>
      <Box
        role="group"
        aria-labelledby={labelId}
        aria-busy={loading}
        sx={{ display: "flex", flexWrap: "wrap", gap: 1.25 }}
      >
        {loading
          ? [0, 1, 2].map((index) => (
              <Skeleton
                key={index}
                variant="rounded"
                width={112}
                height={36}
                sx={{ borderRadius: 999 }}
              />
            ))
          : countries.map(({ code, name }) => (
              <CountryPill
                key={code}
                code={code}
                name={name}
                selected={code === marked}
                onSelect={setMarked}
              />
            ))}
      </Box>
      {message && (
        <Box
          component="p"
          role="status"
          sx={{
            margin: 0,
            marginTop: 1.25,
            fontSize: FONT_SIZE.sm,
            color: error ? "error.main" : colors.muted,
          }}
        >
          {message}
        </Box>
      )}
    </BaseModal>
  );
};
