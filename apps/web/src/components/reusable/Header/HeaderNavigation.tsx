"use client";

import { usePathname } from "next/navigation";
import { useIsStartPage } from "@/hooks/useIsStartPage";
import { isAdminPath } from "@/utils/paths";

/**
 * The header's navigation (`children`: the analysis country). The admin pages show
 * none: their sidebar holds the sections and the session's country, which is fixed.
 * The start page shows none either: its start bar is where the country is chosen.
 */
export const HeaderNavigation: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const pathname = usePathname();
  const startPage = useIsStartPage();
  return isAdminPath(pathname) || startPage ? null : <>{children}</>;
};
