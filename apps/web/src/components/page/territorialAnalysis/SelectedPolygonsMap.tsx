"use client";

import { CircleObject, Map, PolygonObject } from "@/components/reusable/Map";
import { Box } from "@mui/material";
import { useCallback, useContext, useMemo } from "react";
import { LayerTilesOverlay } from "./LayerTilesOverlay";
import { DataContext } from "@/context/DataContext";
import { FarmData } from "@/interfaces/Farm";
import { MAP_FARM_COLOR } from "@/config/mapStyles";
import { getCountryBounds } from "@/utils/countryBounds";

const FARM_STYLE = { color: MAP_FARM_COLOR } as const;

interface SelectedPolygonsMapProps {
  farmsData: FarmData[];
  allPolygonsSelected: boolean;
  selectedPolygonIdAtMap: string | null;
  setSelectedPolygonIdAtMap: (id: string | null) => void;
  layerOpacity: number;
  onBackgroundClick: () => void;
}

export const SelectedPolygonsMap: React.FC<SelectedPolygonsMapProps> = ({
  farmsData,
  allPolygonsSelected,
  selectedPolygonIdAtMap,
  setSelectedPolygonIdAtMap,
  layerOpacity,
  onBackgroundClick,
}) => {
  const { selectedCountry } = useContext(DataContext);
  const countryBounds = getCountryBounds(selectedCountry);

  const handlePolygonClick = useCallback(
    (id: string) => setSelectedPolygonIdAtMap(id),
    [setSelectedPolygonIdAtMap]
  );

  const mapObjects = useMemo(
    () =>
      farmsData
        ?.filter((d) => allPolygonsSelected || selectedPolygonIdAtMap === d.id)
        .map((d) => {
          if (d.polygon.type === "polygon") {
            return {
              id: d.id,
              type: "polygon",
              parts: d.polygon.details?.parts ?? [],
              ...FARM_STYLE,
              onClick: () => handlePolygonClick(d.id),
            } as PolygonObject;
          } else {
            return {
              id: d.id,
              type: "circle",
              center: d.polygon.details?.center ?? null,
              radius: d.polygon.details?.radius ?? 0,
              ...FARM_STYLE,
              onClick: () => handlePolygonClick(d.id),
            } as CircleObject;
          }
        }),
    [farmsData, allPolygonsSelected, selectedPolygonIdAtMap, handlePolygonClick]
  );

  return (
    <Box
      sx={{
        width: "100%",
        height: "100%",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <Map
        mapType="satellite"
        objects={mapObjects}
        autoZoom
        {...(countryBounds
          ? { defaultBounds: countryBounds }
          : { defaultBounds: null, zoom: 2, center: { lat: 0, lng: 0 } })}
        onMapClick={onBackgroundClick}
      >
        <LayerTilesOverlay opacity={layerOpacity} />
      </Map>
    </Box>
  );
};
