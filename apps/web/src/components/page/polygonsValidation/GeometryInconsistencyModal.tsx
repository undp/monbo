"use client";

import React, { useCallback, useContext, useState } from "react";
import { CircleObject, PolygonObject } from "@/components/reusable/Map";
import { RowData, Header } from "@/components/reusable/Table";
import { MapSwatch } from "@/components/reusable/MapSwatch";
import { Text } from "@/components/reusable/Text";
import { BasePolygonModal } from "./BasePolygonModal";
import { RemoveFarmButton } from "./RemoveFarmButton";
import { InconsistentPolygonData } from "@/interfaces/PolygonValidation";
import { MAP_ISSUE_COLOR, mapColorAt } from "@/config/mapStyles";
import {
  errorPointRadius,
  geometryErrorDetail,
  geometryErrorPoint,
} from "@/utils/geometryErrors";
import { localizedPath } from "@/utils/languageChange";
import { useRouter } from "next/navigation";
import {
  getPolygonVertices,
  parseLatitude,
  parseLongitude,
  knownArea,
  parseAreaToHectares,
} from "@/utils/polygons";
import { IconButton, SxProps, Box, Button } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import { useTranslation } from "react-i18next";
import { TFunction } from "i18next";
import { DataContext } from "@/context/DataContext";
import { FarmData } from "@/interfaces/Farm";
import { formatNumber } from "@/utils/numbers";
import { PolygonTypeIcon } from "@/components/reusable/PolygonTypeIcon";

const generateHeaders = (t: TFunction<"translation", undefined>) => {
  const headers: Header[] = [
    {
      name: t("polygonValidation:overlapModal.headers.type"),
      attr: "type",
      type: "icon",
      columnStyle: { width: "16%" },
    },
    {
      name: t("polygonValidation:overlapModal.headers.id"),
      attr: "id",
      type: "label",
      columnStyle: { width: "16%" },
    },
    // {
    //   name: t("polygonValidation:overlapModal.headers.producerId"),
    //   attr: "producerId",
    //   type: "label",
    //   columnStyle: { width: "16%" },
    // },
    {
      name: t("polygonValidation:overlapModal.headers.producer"),
      attr: "producer",
      type: "label",
      columnStyle: { width: "45%" },
    },
    {
      name: t("polygonValidation:overlapModal.headers.area"),
      attr: "area",
      type: "label",
      columnStyle: { width: "23%" },
    },
  ];
  return headers;
};

const foldedCellsStyle: SxProps = {
  backgroundColor: "#f9f9f9",
  fontWeight: 500,
  fontSize: 14,
  paddingTop: 0,
  paddingBottom: 0,
  textAlign: "right",
};

const getFoldedRows = (
  farm: FarmData,
  t: TFunction<"translation", undefined>
) => {
  if (farm.polygon.type === "point") {
    return [
      {
        cellStyle: foldedCellsStyle,
        cells: {
          producer: { value: "" },
          producerId: { value: "" },
          type: { value: "1" },
          id: { value: parseLatitude(farm.polygon.details.center.lat) },
          area: {
            value: parseLongitude(farm.polygon.details.center.lng),
          },
        },
      },
    ];
  }
  if (farm.polygon.type === "polygon") {
    return (
      getPolygonVertices(farm.polygon.details?.parts ?? [], t).map(
        ({ label, point }, idx, array) => ({
        cellStyle: {
          ...foldedCellsStyle,
          ...(idx < array.length - 1
            ? {
                border: 0,
              }
            : {
                paddingBottom: 1,
              }),
        },
        cells: {
          producer: { value: "" },
          producerId: { value: "" },
          type: { value: label },
          id: { value: parseLatitude(point.lat) },
          area: { value: parseLongitude(point.lng) },
        },
        })
      )
    );
  }
  return [];
};

const generateRows = (
  data: Exclude<InconsistentPolygonData, { type: "overlap" }>,
  farmsData: FarmData[],
  openedRows: string[],
  t: TFunction<"translation", undefined>,
  language: string
): RowData<Exclude<InconsistentPolygonData, { type: "overlap" }>>[] => {
  return data.farmIds.map((farmId, idx) => {
    const farm = farmsData.find((farm) => farm.id === farmId);
    if (!farm) return null;
    const area = knownArea(farm.polygon.area);

    return {
      haveActions: true,
      cells: {
        producer: {
          value: (
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              <MapSwatch color={mapColorAt(idx)} />
              {farm.producer}
            </Box>
          ),
        },
        // producerId: { value: farm.producerId },
        type: {
          icon: <PolygonTypeIcon polygonType={farm.polygon.type} />,
        },
        id: { value: farm.id },
        area: {
          // 0 is a computed area; only a failed one is unknown
          value:
            area !== null
              ? parseAreaToHectares(area, 2, false, language)
              : t("common:na"),
        },
      },
      data,
      isOpen: openedRows.includes(farm.id),
      cellStyle: {
        border: openedRows.includes(farm.id) ? 0 : undefined,
      },
      foldedRows: [
        {
          cellStyle: { ...foldedCellsStyle, border: 0, paddingTop: 1 },
          cells: {
            producer: { value: "" },
            producerId: { value: "" },
            type: { value: t("common:point") },
            id: { value: t("common:latitude") },
            area: { value: t("common:longitude") },
          },
        },
        ...getFoldedRows(farm, t),
      ],
    };
  }) as RowData<Exclude<InconsistentPolygonData, { type: "overlap" }>>[];
};
const generateMapObjects = (
  inconsistency: Exclude<InconsistentPolygonData, { type: "overlap" }>,
  farmsData: FarmData[]
): (CircleObject | PolygonObject)[] => {
  const objects: (CircleObject | PolygonObject)[] = inconsistency.farmIds.map(
    (farmId, i) => {
      const farm = farmsData.find((farm) => farm.id === farmId)!;
      if (farm.polygon.type === "point") {
        return {
          id: farmId,
          type: "circle",
          center: farm.polygon.details.center,
          radius: farm.polygon.details.radius,
          color: mapColorAt(i),
          showPoints: true,
        };
      }
      return {
        id: farmId,
        type: "polygon",
        parts: farm.polygon.details?.parts ?? [],
        color: mapColorAt(i),
        showPoints: true,
      };
    }
  );

  const point = geometryErrorPoint(inconsistency);
  const farm = farmsData.find(({ id }) => id === inconsistency.farmIds[0]);
  if (point && farm)
    objects.push({
      id: "error-point",
      type: "circle",
      center: point,
      color: MAP_ISSUE_COLOR,
      fill: true,
      radius: errorPointRadius(farm),
    });

  return objects;
};

interface Props {
  isOpen: boolean;
  handleClose: () => void;
  row: RowData<Exclude<InconsistentPolygonData, { type: "overlap" }>> | null;
}

export const GeometryInconsistencyModal: React.FC<Props> = ({
  isOpen,
  handleClose,
  row,
}) => {
  const { t, i18n } = useTranslation();
  const [openedRows, setOpenedRows] = useState<string[]>([]);
  const { farmsData, uploadSources, farmsSourcesRevision } = useContext(DataContext);
  const router = useRouter();

  const headers = generateHeaders(t);

  const handleModalClose = useCallback(() => {
    setOpenedRows([]);
    handleClose();
  }, [handleClose]);

  return (
    <BasePolygonModal
      size="xl"
      title={t("polygonValidation:geometryInconsistencyModal.title")}
      icon={<ErrorOutlineRoundedIcon />}
      tone="bad"
      hideCloseButton
      isOpen={isOpen}
      row={row}
      handleClose={handleModalClose}
      rowsGenerator={(row) =>
        generateRows(row, farmsData ?? [], openedRows, t, i18n.language)
      }
      mapObjectsGenerator={(row) => generateMapObjects(row, farmsData ?? [])}
      mapCenter={{ lat: 0, lng: 0 }}
      tableTitle={
        <Text variant="body1" bold>
          {t("polygonValidation:geometryInconsistencyModal.tableTitle")}
        </Text>
      }
      tableProps={{
        headers,
        actions: (item, idx) => (
          <IconButton
            // Icon only: named by its farm, and saying whether its row is open
            aria-label={t("polygonValidation:geometryInconsistencyModal.farmDetails", {
              id: item.data?.farmIds[idx],
              interpolation: { escapeValue: false },
            })}
            aria-expanded={openedRows.includes(item.data!.farmIds[idx])}
            onClick={() =>
              setOpenedRows((prev) => {
                if (!item.data) return prev;
                if (prev.includes(item.data?.farmIds[idx])) {
                  return prev.filter((id) => id !== item.data?.farmIds[idx]);
                }
                return [item.data?.farmIds[idx]]; // Include ...prev if want to keep the previous state
              })
            }
          >
            {openedRows.includes(item.data!.farmIds[idx]) ? (
              <ExpandLessIcon />
            ) : (
              <ExpandMoreIcon />
            )}
          </IconButton>
        ),
      }}
      footer={
        <>
          {row?.data && (
            <RemoveFarmButton
              farmId={row.data.farmIds[0]}
              onRemoved={handleModalClose}
            />
          )}
          {/* Only when the farms came from the flow's upload list */}
          {(uploadSources.length > 0 || farmsSourcesRevision !== null) && (
            <Button
              variant="outlined"
              onClick={() =>
                router.push(
                  localizedPath("/polygons-validation/upload-data", i18n.language)
                )
              }
            >
              {t("polygonValidation:geometryInconsistencyModal.fixAndUpload")}
            </Button>
          )}
          <Button variant="contained" onClick={handleModalClose}>
            {t("common:close")}
          </Button>
        </>
      }
    >
      <Box
        sx={{
          mt: 2,
          display: "flex",
          flexDirection: "column",
          gap: 2,
          p: 1,
        }}
      >
        <Text variant="body1" bold>
          {t("polygonValidation:geometryInconsistencyModal.contentTitle")}
        </Text>
        <Text variant="body2">
          {t(`polygonValidation:inconsistenciesTypes:${row?.data?.type}`)}
        </Text>
        {row?.data?.type === "point_area_over_limit" ? (
          <Text variant="body2">
            {t("polygonValidation:geometryInconsistencyModal.pointAreaOverLimit", {
              area: formatNumber(row.data.data.areaHectares, 2, i18n.language),
              max: formatNumber(row.data.data.maxAreaHectares, 2, i18n.language),
            })}
          </Text>
        ) : (
          row?.data && (
            <Text variant="body2">
              {geometryErrorDetail(row.data, t, i18n.language)}
            </Text>
          )
        )}
        {row?.data?.type === "invalid_geometry" && !!row.data.data.reason && (
          <Box component="details">
            <Box component="summary" sx={{ cursor: "pointer" }}>
              <Text variant="body2" component="span">
                {t("polygonValidation:geometryInconsistencyModal.systemFeedback")}
              </Text>
            </Box>
            <Text variant="body2" component="code">
              {row.data.data.reason}
            </Text>
          </Box>
        )}
      </Box>
    </BasePolygonModal>
  );
};
