"use client";

import { useContext, useEffect } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { DataContext } from "@/context/DataContext";
import i18nConfig from "@/i18nConfig";
import { withoutLocale } from "@/utils/flowStages";
import { localizedPath } from "@/utils/languageChange";

/**
 * Renders its children only once an analysis country is selected, and sends the
 * user to the landing page when there is none, where the country is chosen in a
 * prompt that then opens the page that was asked for.
 */
export const RequireCountry: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { selectedCountry, countryHydrated, setCountryPrompt } =
    useContext(DataContext);
  const router = useRouter();
  const pathname = usePathname();
  const { locale = i18nConfig.defaultLocale } = useParams<{ locale?: string }>();

  useEffect(() => {
    if (countryHydrated && !selectedCountry) {
      setCountryPrompt({ type: "navigate", path: withoutLocale(pathname) });
      router.replace(localizedPath("/", locale));
    }
  }, [countryHydrated, selectedCountry, setCountryPrompt, router, locale, pathname]);

  if (!countryHydrated || !selectedCountry) return null;
  return <>{children}</>;
};
