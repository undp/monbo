"use client";

import { useContext, useEffect } from "react";
import { usePathname } from "next/navigation";
import { DataContext } from "@/context/DataContext";
import { withoutLocale } from "@/utils/flowStages";

/**
 * On every change of flow page: opens it at its top and remembers it, so the
 * header's "Analysis" can come back to it. A change of the query alone keeps the
 * pathname, so it neither scrolls nor records.
 */
export const FlowRouteEffects: React.FC = () => {
  const pathname = usePathname();
  const { setLastFlowPath } = useContext(DataContext);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
    setLastFlowPath(withoutLocale(pathname));
  }, [pathname, setLastFlowPath]);

  return null;
};
