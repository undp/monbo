import { useContext, useEffect, useRef } from "react";
import { ReportContext } from "@/context/ReportContext";
import { useReportPreviewRequest } from "@/hooks/useReportPreviewRequest";

/**
 * Asks for the report's preview once per visit, as soon as the choice has
 * something to render. A later change of choice leaves it stale: the user
 * updates it.
 */
export const useAutoReportPreview = () => {
  const { farmCount } = useContext(ReportContext);
  const { missing, request } = useReportPreviewRequest();
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || missing || farmCount === 0) return;
    asked.current = true;
    request();
  }, [missing, farmCount, request]);
};
