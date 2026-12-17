import { DataContext } from "@/context/DataContext";
import { useRouter } from "next/navigation";
import { useCallback, useContext, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { localizedPath } from "@/utils/languageChange";

export const useModuleRouter = (path?: string) => {
  const { farmsData } = useContext(DataContext);
  const dataRef = useRef(farmsData);
  const router = useRouter();
  const { i18n } = useTranslation();

  useEffect(() => {
    dataRef.current = farmsData;
  }, [farmsData]);

  const goToPath = useCallback(() => {
    if (!path) return;
    if (path === "/") {
      router.push(localizedPath(path, i18n.language));
      return;
    }

    router.push(
      localizedPath(!dataRef.current ? `${path}/upload-data` : path, i18n.language)
    );
  }, [path, router, i18n.language]);

  return goToPath;
};
