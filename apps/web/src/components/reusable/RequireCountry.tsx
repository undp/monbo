"use client";

import { useContext, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { DataContext } from "@/context/DataContext";
import i18nConfig from "@/i18nConfig";
import { localizedPath } from "@/utils/languageChange";

/**
 * Renders its children only once an analysis country is selected, and sends the
 * user to the landing page (where the country is chosen, after an explanation) when
 * there is none.
 */
export const RequireCountry: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { selectedCountry, countryHydrated, setCountryPromptOpen } = useContext(DataContext);
  const router = useRouter();
  const { locale = i18nConfig.defaultLocale } = useParams<{ locale?: string }>();

  useEffect(() => {
    if (countryHydrated && !selectedCountry) {
      setCountryPromptOpen(true);
      router.replace(localizedPath("/", locale));
    }
  }, [countryHydrated, selectedCountry, setCountryPromptOpen, router, locale]);

  if (!countryHydrated || !selectedCountry) return null;
  return <>{children}</>;
};
