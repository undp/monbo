import type { FarmData } from "@/interfaces/Farm";
import type { SearchSpec } from "./search";

const FARM_SEARCH_FIELDS = ["id", "producer", "cropType"] as const;

/** Farm ID, producer and crop type: what every farm search looks in. */
export const FARM_SEARCH: SearchSpec<FarmData> = {
  keys: [...FARM_SEARCH_FIELDS],
  values: (farm) => FARM_SEARCH_FIELDS.map((field) => farm[field]),
};

/** The same fields, for a list of items that carry their farm under `farm`. */
export const FARM_VIEW_SEARCH: SearchSpec<{ farm: FarmData }> = {
  keys: FARM_SEARCH_FIELDS.map((field) => `farm.${field}`),
  values: ({ farm }) => FARM_SEARCH.values(farm),
};
