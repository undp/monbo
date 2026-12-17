import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  FarmValidationView,
  ValidationTab,
  defaultValidationTab,
  parseValidationTab,
} from "@/utils/validationResults";

/**
 * The stage 1 results' tab, kept in the URL (`?status=`) next to the search.
 * Without one in the URL it follows the data: "overlap" while any farm overlaps,
 * else "error" while any has a geometry error, else "ready".
 */
export const useValidationTab = (
  views: FarmValidationView[]
): [ValidationTab, (tab: ValidationTab) => void] => {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { replace } = useRouter();
  const tab =
    parseValidationTab(searchParams.get("status")) ?? defaultValidationTab(views);

  const setTab = useCallback(
    (next: ValidationTab) => {
      const params = new URLSearchParams(searchParams);
      params.set("status", next);
      replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, replace, searchParams]
  );

  return [tab, setTab];
};
