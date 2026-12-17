"use client";

import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";
import {
  APIProvider,
  ControlPosition,
  Map as GoogleMap,
  GoogleMapsContext,
  MapControl,
  useMap,
} from "@vis.gl/react-google-maps";
import { GCP_MAPS_PLATFORM_API_KEY } from "@/config/env";
import { Coordinates, PolygonPart } from "@/interfaces/Map";
import { isEqual } from "lodash";
import { Box, IconButton } from "@mui/material";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { FOCUS_RING_INSET } from "@/config/focusRing";
import { haloOptions, shapeOptions } from "@/config/mapStyles";

import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import CropFreeIcon from "@mui/icons-material/CropFree";

interface MapObject {
  id: string;
  color: string;
  fill?: boolean;
  showPoints?: boolean;
  onClick?: () => void;
}

export interface PolygonObject extends MapObject {
  type: "polygon";
  // Each part is drawn with its holes; the API orients the rings so they show empty
  parts: PolygonPart[];
}
export interface CircleObject extends MapObject {
  type: "circle";
  center: Coordinates;
  radius: number;
}

interface MapProps {
  mapType?: "satellite" | "roadmap" | "hybrid" | "terrain";
  center?: Coordinates;
  defaultBounds?: google.maps.LatLngBoundsLiteral | null;
  objects?: (PolygonObject | CircleObject)[];
  autoZoom?: boolean;
  zoom?: number;
  onMapClick?: () => void;
  children?: React.ReactNode;
}

export const Map: React.FC<MapProps> = ({
  center,
  defaultBounds,
  objects = [],
  mapType = "satellite",
  zoom,
  autoZoom,
  onMapClick,
  children,
}) => {
  return (
    <APIProvider apiKey={GCP_MAPS_PLATFORM_API_KEY}>
      <GoogleMap
        mapId={"test"}
        {...(defaultBounds
          ? { defaultBounds }
          : { defaultZoom: zoom || 15, defaultCenter: center })}
        disableDefaultUI={true}
        mapTypeId={mapType}
      >
        <MapControl position={ControlPosition.RIGHT_BOTTOM}>
          <CustomMapControls objects={objects} />
        </MapControl>
        <MapClickHandler onClick={onMapClick} />
        {autoZoom && <AutoZoomMap objects={objects} />}
        {objects.map((obj, idx) => {
          switch (obj.type) {
            case "polygon":
              return obj.parts.map((part, partIdx) => (
                <MapPolygon
                  key={`${idx}-${partIdx}`}
                  part={part}
                  color={obj.color}
                  fill={obj.fill}
                  showPoints={obj.showPoints}
                  onClick={obj.onClick}
                />
              ));
            case "circle":
              return (
                <CircleMarker
                  key={idx}
                  center={obj.center}
                  radius={obj.radius}
                  color={obj.color}
                  fill={obj.fill}
                  showPoints={obj.showPoints}
                  onClick={obj.onClick}
                />
              );
          }
        })}
        {children}
      </GoogleMap>
    </APIProvider>
  );
};

const centerMap = (
  map: google.maps.Map,
  objects: (PolygonObject | CircleObject)[]
) => {
  const bounds = new google.maps.LatLngBounds();
  objects.forEach((obj) => {
    if (obj.type === "circle") {
      const circleBounds = new google.maps.Circle({
        center: obj.center,
        radius: obj.radius,
      }).getBounds();
      if (circleBounds) bounds.union(circleBounds);
    } else if (obj.type === "polygon") {
      obj.parts.forEach((part) =>
        part.exterior.forEach((point) => bounds.extend(point))
      );
    }
  });
  map.fitBounds(bounds);
};

// The map's own controls: white cards with an ink icon, as Google Maps draws its own
const CONTROL_CARD = {
  backgroundColor: FLOW_COLORS.white,
  border: `1px solid ${FLOW_COLORS.line}`,
  borderRadius: "8px",
  boxShadow: "0 1px 4px rgba(11, 37, 69, 0.18)",
} as const;
const CONTROL_ICON = {
  width: 36,
  height: 36,
  color: FLOW_COLORS.ink2,
  "&:hover": { backgroundColor: FLOW_COLORS.blue25, color: FLOW_COLORS.blue },
  "&.Mui-focusVisible": FOCUS_RING_INSET,
} as const;
const CONTROL = { ...CONTROL_CARD, ...CONTROL_ICON } as const;

interface CustomMapControlsProps {
  objects: (PolygonObject | CircleObject)[];
}
export const CustomMapControls: React.FC<CustomMapControlsProps> = ({ objects }) => {
  const { t } = useTranslation();
  const map = useMap();

  const onZoomIn = useCallback(() => {
    if (!map) return;

    const currentZoom = map.getZoom() || 0;
    map.setZoom(currentZoom + 1);
  }, [map]);

  const onZoomOut = useCallback(() => {
    if (!map) return;

    const currentZoom = map.getZoom() || 20;
    map.setZoom(currentZoom - 1);
  }, [map]);

  const onCenter = useCallback(() => {
    if (!map) return;

    centerMap(map, objects);
  }, [map, objects]);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1, padding: 1.25 }}>
      <IconButton aria-label={t("common:mapControls:center")} onClick={onCenter} sx={CONTROL}>
        <CropFreeIcon fontSize="small" />
      </IconButton>
      {/* Zoom in and out, as one white card */}
      <Box sx={{ ...CONTROL_CARD, display: "flex", flexDirection: "column" }}>
        <IconButton
          aria-label={t("common:mapControls:zoomIn")}
          onClick={onZoomIn}
          sx={{ ...CONTROL_ICON, borderRadius: "8px 8px 0 0" }}
        >
          <AddIcon fontSize="small" />
        </IconButton>
        <Box sx={{ height: "1px", backgroundColor: FLOW_COLORS.line }} />
        <IconButton
          aria-label={t("common:mapControls:zoomOut")}
          onClick={onZoomOut}
          sx={{ ...CONTROL_ICON, borderRadius: "0 0 8px 8px" }}
        >
          <RemoveIcon fontSize="small" />
        </IconButton>
      </Box>
    </Box>
  );
};

interface MapClickHandlerProps {
  onClick?: () => void;
}
const MapClickHandler = ({ onClick }: MapClickHandlerProps) => {
  const map = useContext(GoogleMapsContext)?.map;

  useEffect(() => {
    if (!map || !onClick) return;

    const mapClickListener = map.addListener("click", () => onClick());
    return () => {
      google.maps.event.removeListener(mapClickListener);
    };
  });

  return null;
};

const generateCircle = (
  obj: google.maps.Circle,
  center: Coordinates,
  radius: number,
  options: google.maps.CircleOptions
) => (
  obj.setOptions(options),
  obj.setCenter(center),
  obj.setRadius(radius)
);

const dotOptions = (color: string): google.maps.CircleOptions => ({
  strokeColor: color,
  fillColor: color,
  strokeWeight: 2,
  fillOpacity: 1,
});

interface AutoZoomMapProps {
  objects: (PolygonObject | CircleObject)[];
}
const hasSize = (map: google.maps.Map) => {
  const div = map.getDiv();
  return div.clientWidth > 0 && div.clientHeight > 0;
};

export const AutoZoomMap = ({ objects }: AutoZoomMapProps) => {
  const map = useContext(GoogleMapsContext)?.map;
  const previousObjectsRef = useRef<string[]>([]);
  const sizedRef = useRef(false);
  const objectsRef = useRef(objects);

  useEffect(() => {
    objectsRef.current = objects;
  }, [objects]);

  // A map whose box has no size yet can't be fitted: fitBounds would land on a
  // world zoom and the ids would count as done
  useEffect(() => {
    if (!map) return;
    if (!objects.length) return;
    if (!hasSize(map)) return;
    const objsIds = objects.map((o) => o.id);
    if (isEqual(previousObjectsRef.current, objsIds)) return;
    previousObjectsRef.current = objsIds;
    sizedRef.current = true;
    centerMap(map, objects);
  }, [map, objects]);

  // The box can get its size after the map was created (a flex layout)
  useEffect(() => {
    if (!map || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (sizedRef.current || !hasSize(map)) return;
      const current = objectsRef.current;
      if (!current.length) return;
      sizedRef.current = true;
      previousObjectsRef.current = current.map((o) => o.id);
      centerMap(map, current);
    });
    observer.observe(map.getDiv());
    return () => observer.disconnect();
  }, [map]);

  return null;
};

interface CircleMarkerProps {
  center: Coordinates;
  radius: number;
  color: string;
  fill?: boolean;
  showPoints?: boolean;
  onClick?: () => void;
}

const CircleMarker = ({
  center,
  radius,
  color,
  showPoints,
  fill,
  onClick,
}: CircleMarkerProps) => {
  const map = useContext(GoogleMapsContext)?.map;
  const circle = useRef(new google.maps.Circle()).current;
  const haloCircle = useRef(new google.maps.Circle()).current;
  const centerCircle = useRef(new google.maps.Circle()).current;
  const clickListenerRef = useRef<google.maps.MapsEventListener | null>(null);
  generateCircle(circle, center, radius, shapeOptions(color, fill));
  generateCircle(haloCircle, center, radius, haloOptions());

  useEffect(() => {
    if (map) {
      haloCircle.setMap(map);
      circle.setMap(map);
      if (clickListenerRef.current) {
        google.maps.event.removeListener(clickListenerRef.current);
      }

      clickListenerRef.current = circle.addListener("click", () => onClick?.());

      if (showPoints) {
        generateCircle(centerCircle, center, 3, dotOptions(color));
        centerCircle.setMap(map);
      }
    }
    return () => {
      haloCircle.setMap(null);
      circle.setMap(null);
      centerCircle.setMap(null);
    };
  }, [center, centerCircle, circle, haloCircle, color, map, onClick, showPoints]);

  return null;
};

interface PolygonProps {
  part: PolygonPart;
  color: string;
  fill?: boolean;
  showPoints?: boolean;
  onClick?: () => void;
}
export const MapPolygon = ({ part, color, fill, showPoints, onClick }: PolygonProps) => {
  const map = useContext(GoogleMapsContext)?.map;
  const polygon = useRef(new google.maps.Polygon()).current;
  const halo = useRef(new google.maps.Polygon()).current;
  // The exterior, then the holes
  const paths = useMemo(() => [part.exterior, ...part.holes], [part]);
  const vertices = useMemo(() => paths.flat(), [paths]);
  const points = useRef(vertices.map(() => new google.maps.Circle())).current;
  const clickListenerRef = useRef<google.maps.MapsEventListener | null>(null);

  polygon.setOptions(shapeOptions(color, fill));
  polygon.setPaths(paths);
  halo.setOptions(haloOptions());
  halo.setPaths(paths);

  useEffect(() => {
    if (map) {
      halo.setMap(map);
      polygon.setMap(map);
      if (clickListenerRef.current) {
        google.maps.event.removeListener(clickListenerRef.current);
      }

      clickListenerRef.current = polygon.addListener("click", () =>
        onClick?.()
      );

      if (showPoints) {
        vertices.forEach((point, idx) => {
          generateCircle(points[idx], point, 3, dotOptions(color));
          points[idx].setMap(map);
        });
      }
    }

    return () => {
      halo.setMap(null);
      polygon.setMap(null);
      points.forEach((point) => point.setMap(null));
    };
  }, [color, map, onClick, vertices, points, polygon, halo, showPoints]);

  return null;
};
