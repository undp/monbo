"use client";

import { GoogleMapsContext } from "@vis.gl/react-google-maps";
import { useContext, useEffect, useRef } from "react";
import { LAYER_ANALYSIS_TILES_URL } from "@/config/env";
import { DataContext } from "@/context/DataContext";
import { useLayerReading } from "@/hooks/useLayerRules";
import { useSelectedMap } from "@/hooks/useSelectedMapName";

export const LAYER_TILE_OPACITY = 0.5;

interface LayerTilesOverlayProps {
  opacity?: number;
}

export const LayerTilesOverlay = ({
  opacity = LAYER_TILE_OPACITY,
}: LayerTilesOverlayProps) => {
  const { id, version } = useSelectedMap();
  // Layer ids are numbered within each country.
  const { selectedCountry } = useContext(DataContext);
  // The API paints a `required` layer green
  const required = useLayerReading(id).category?.polarity === "required";
  const map = useContext(GoogleMapsContext)?.map;
  const overlayRef = useRef<google.maps.ImageMapType | null>(null);
  const opacityRef = useRef(opacity);

  // Declared before the build effect so a rebuilt overlay starts at the current opacity
  useEffect(() => {
    opacityRef.current = opacity;
  }, [opacity]);

  useEffect(() => {
    if (!map) return;

    const overlay = new google.maps.ImageMapType({
      name: "Layer tiles",
      // `v` changes when the layer's raster is replaced, and `p` when its color
      // follows its category, so cached tiles aren't reused
      getTileUrl: (coord, zoom) =>
        zoom < 12
          ? null
          : `${LAYER_ANALYSIS_TILES_URL}/${selectedCountry}/${id}/dynamic/${zoom}/${coord.x}/${coord.y}.png?v=${version}${required ? "&p=required" : ""}`,
      tileSize: new google.maps.Size(256, 256),
      maxZoom: 20,
      minZoom: 12,
      opacity: opacityRef.current,
    });
    overlayRef.current = overlay;
    map.overlayMapTypes.push(overlay);

    return () => {
      overlayRef.current = null;
      // Google disables its API when it rejects the key: getArray() then returns undefined
      const overlays: (google.maps.MapType | null)[] | undefined =
        map.overlayMapTypes.getArray();
      const idx = overlays?.indexOf(overlay) ?? -1;
      if (idx > -1) {
        map.overlayMapTypes.removeAt(idx);
      }
    };
  }, [id, version, required, selectedCountry, map]);

  // The Maps API is disabled when Google rejects the key: its methods may be no-ops
  useEffect(() => {
    overlayRef.current?.setOpacity?.(opacity);
  }, [opacity]);

  return null;
};
