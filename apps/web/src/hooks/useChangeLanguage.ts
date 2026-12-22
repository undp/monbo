"use client";

import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import i18nConfig from "@/i18nConfig";
import { localizedPath, startLanguageChange } from "@/utils/languageChange";

export const LANGUAGES = [
  { name: "common:language:nameEs", locale: "es" },
  { name: "common:language:nameEn", locale: "en" },
];

/** Switches the language, keeping the path and query. Picking the current one does nothing. */
export const useChangeLanguage = () => {
  const { i18n } = useTranslation();
  const router = useRouter();
  const currentPathname = usePathname();
  const searchParams = useSearchParams();
  const currentLocale = i18n.language;

  const changeLanguage = useCallback(
    (locale: string) => {
      if (locale === currentLocale) return;

      // set cookie for next-i18n-router
      const days = 30;
      const date = new Date();
      date.setTime(date.getTime() + days * 24 * 60 * 60 * 1000);
      const expires = date.toUTCString();
      document.cookie = `NEXT_LOCALE=${locale};expires=${expires};path=/`;

      // Pages remount in the new language; this lets them keep unsaved input.
      startLanguageChange();

      // Redirect to the same page in the new locale. The path may carry a locale
      // prefix, even the default one (e.g. /es/admin): strip whichever it has.
      const [, first, ...rest] = currentPathname.split("/");
      const path = i18nConfig.locales.includes(first)
        ? `/${rest.join("/")}`
        : currentPathname;
      router.push(`${localizedPath(path, locale)}?${searchParams.toString()}`);

      router.refresh();
    },
    [currentLocale, currentPathname, router, searchParams]
  );

  return { currentLocale, changeLanguage };
};
