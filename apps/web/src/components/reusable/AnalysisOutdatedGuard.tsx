"use client";

import { useContext, useEffect } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { DataContext } from "@/context/DataContext";
import { localizedPath } from "@/utils/languageChange";

interface Props {
  locale: string;
  children: ReactNode;
}

/**
 * Keep old analysis and report screens hidden while the updated raster is analysed:
 * the layers page recalculates it with the same subset and layers.
 */
export const AnalysisOutdatedGuard = ({ locale, children }: Props) => {
  const { analysisOutdated } = useContext(DataContext);
  const router = useRouter();

  useEffect(() => {
    if (analysisOutdated) {
      router.replace(localizedPath("/territorial-analysis/layers", locale));
    }
  }, [analysisOutdated, locale, router]);

  return analysisOutdated ? null : children;
};
