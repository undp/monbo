"use client";

import { useTranslation } from "react-i18next";
import { useRouter } from "next/navigation";
import { localizedPath } from "@/utils/languageChange";
import { StepFooter } from "@/components/page/flow/StepFooter";
import { useChangeLayers } from "./ChangeLayersButton";

/** Closes stage 2: back to the layers page and on to the report page. */
export function PageFooter() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const changeLayers = useChangeLayers();

  return (
    <StepFooter
      wide
      label={t("flow:stepFooter.label")}
      back={{
        label: t("territorialAnalysis:results.changeLayers"),
        onClick: changeLayers,
      }}
      primary={{
        label: t("territorialAnalysis:footer.toReport"),
        onClick: () =>
          router.push(localizedPath("/report-generation", i18n.language)),
        icon: "forward",
      }}
    />
  );
}
