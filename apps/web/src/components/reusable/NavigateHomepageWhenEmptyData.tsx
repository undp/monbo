"use client";

import { useContext, useEffect } from "react";
import { DataContext } from "@/context/DataContext";
import { useParams, useRouter } from "next/navigation";
import i18nConfig from "@/i18nConfig";
import { localizedPath } from "@/utils/languageChange";

export const NavigateHomepageWhenEmptyData: React.FC = () => {
  const { farmsData } = useContext(DataContext);
  const router = useRouter();
  const { locale = i18nConfig.defaultLocale } = useParams<{ locale?: string }>();

  useEffect(() => {
    if (!farmsData) {
      router.push(localizedPath("/", locale));
    }
  }, [farmsData, router, locale]);

  return null;
};
