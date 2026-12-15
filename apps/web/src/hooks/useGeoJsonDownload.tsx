import { useCallback, useContext } from "react";
import { saveAs } from "file-saver";
import { SnackbarContext } from "@/context/SnackbarContext";
import { useTranslation } from "react-i18next";

// A type, not an interface: the image endpoint's body takes it as a plain object.
export type GeoJsonFeature = {
  type: "Feature";
  properties: Record<string, unknown>;
  geometry:
    | { type: "Point"; coordinates: number[] }
    | { type: "Polygon"; coordinates: number[][][] }
    | { type: "MultiPolygon"; coordinates: number[][][][] };
};

export interface GeoJsonData {
  type: "FeatureCollection";
  features: GeoJsonFeature[];
}

// TRACES accepts 25 MB per due-diligence statement, all GeoJSON files included (its error 16)
export const TRACES_MAX_FILE_BYTES = 25_000_000;

export const useGeoJsonDownload = () => {
  const { openSnackbar } = useContext(SnackbarContext);
  const { t, i18n } = useTranslation(["common"]);

  return useCallback(
    async (data: GeoJsonData, filename: string) => {
      try {
        const blob = new Blob([JSON.stringify(data)], {
          type: "application/geo+json",
        });
        saveAs(blob, filename);
        if (blob.size > TRACES_MAX_FILE_BYTES) {
          const size = (blob.size / 1_000_000).toLocaleString(i18n.language, {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          });
          openSnackbar({
            message: t("common:snackbarAlerts:geoJsonOverTracesLimit", { size }),
            type: "warning",
          });
        }
      } catch (error) {
        console.error("Error generating GeoJSON:", error);
        openSnackbar({
          message: t("common:snackbarAlerts:errorGeneratingGeoJsonFile"),
          type: "error",
        });
      }
    },
    [openSnackbar, t, i18n.language]
  );
};
