"use client";

import React, { useContext, useMemo } from "react";
import { CircleObject, PolygonObject } from "@/components/reusable/Map";
import { RowData } from "@/components/reusable/Table";
import { BasePolygonModal } from "./BasePolygonModal";
import { Text } from "@/components/reusable/Text";
import { FarmData } from "@/interfaces/Farm";
import { MAP_FARM_COLOR } from "@/config/mapStyles";
import {
  getPolygonVertices,
  knownArea,
  parsePolygonArea,
  parseLatitude,
  parseLongitude,
} from "@/utils/polygons";
import { useTranslation } from "react-i18next";
import { TFunction } from "i18next";
import PentagonOutlinedIcon from "@mui/icons-material/PentagonOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import { Box } from "@mui/material";
import { DataContext } from "@/context/DataContext";
import { FarmValidationStatus } from "@/interfaces/PolygonValidation";
import { ValidManuallyChip } from "./ValidManuallyChip";

const generateRows = (
  farm: FarmData,
  t: TFunction<"translation", undefined>
) => {
  if (farm.polygon.type === "point") {
    return [
      {
        cells: {
          point: { value: "1" },
          latitude: { value: parseLatitude(farm.polygon.details.center.lat) },
          longitude: { value: parseLongitude(farm.polygon.details.center.lng) },
        },
      },
    ];
  }
  return getPolygonVertices(farm.polygon.details?.parts ?? [], t).map(
    ({ label, point }) => ({
      cells: {
        point: { value: label },
        latitude: { value: parseLatitude(point.lat) },
        longitude: { value: parseLongitude(point.lng) },
      },
    })
  );
};

const FARM_STYLE = { color: MAP_FARM_COLOR, fill: true } as const;

const generateMapObjects = (
  farm: FarmData
): (CircleObject | PolygonObject)[] => {
  if (farm.polygon.type === "point") {
    return [
      {
        id: farm.id,
        type: "circle",
        center: farm.polygon.details.center,
        radius: farm.polygon.details.radius,
        ...FARM_STYLE,
        showPoints: true,
      },
    ];
  }
  return [
    {
      id: farm.id,
      type: "polygon",
      parts: farm.polygon.details?.parts ?? [],
      ...FARM_STYLE,
      showPoints: true,
    },
  ];
};

interface PolygonDetailModalProps {
  isOpen: boolean;
  handleClose: () => void;
  row: RowData<FarmData> | null;
}

export const PolygonDetailModal: React.FC<PolygonDetailModalProps> = ({
  isOpen,
  handleClose,
  row,
}) => {
  const { polygonsValidationResults } = useContext(DataContext);
  const { t, i18n } = useTranslation();

  const data = row?.data;
  const known = knownArea(data?.polygon.area);
  const area = known === null ? null : parsePolygonArea(known, i18n.language);

  const isManuallyValidated = useMemo(
    () =>
      polygonsValidationResults?.farmResults.find(
        (fr) => fr.farmId === data?.id
      )?.status === FarmValidationStatus.VALID_MANUALLY,
    [polygonsValidationResults, data?.id]
  );

  if (!data) return null;

  return (
    <BasePolygonModal
      isOpen={isOpen}
      row={row}
      handleClose={handleClose}
      rowsGenerator={(farm) => generateRows(farm, t)}
      mapObjectsGenerator={generateMapObjects}
      title={`${
        data.polygon.type === "point" ? t("common:point") : t("common:polygon")
      } · ID ${data.id}`}
      icon={
        data.polygon.type === "point" ? <PlaceOutlinedIcon /> : <PentagonOutlinedIcon />
      }
      mapCenter={data.polygon.details?.center ?? { lat: 0, lng: 0 }}
      tableTitle={
        <Box
          sx={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text variant="body1" bold>
            {area ? `${data.producer} · ${area}` : data.producer}
          </Text>
          {isManuallyValidated && <ValidManuallyChip />}
        </Box>
      }
      tableProps={{
        headers: [
          { name: t("common:point"), attr: "point", type: "label" },
          { name: t("common:latitude"), attr: "latitude", type: "label" },
          { name: t("common:longitude"), attr: "longitude", type: "label" },
        ],
      }}
    />
  );
};
