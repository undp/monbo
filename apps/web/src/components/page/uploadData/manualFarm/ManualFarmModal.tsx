"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import AddLocationAltOutlinedIcon from "@mui/icons-material/AddLocationAltOutlined";
import EditLocationAltOutlinedIcon from "@mui/icons-material/EditLocationAltOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import TipsAndUpdatesOutlinedIcon from "@mui/icons-material/TipsAndUpdatesOutlined";
import { FLOW_COLORS, VISUALLY_HIDDEN } from "@/components/page/flow/flowStyles";
import { FarmRow } from "@/interfaces/FarmRow";
import { useTouchScreen } from "@/hooks/useTouchScreen";
import { useUploadFields } from "@/hooks/useUploadFields";
import {
  areaToRadius,
  drawingBounds,
  drawingToGeometryFields,
  farmRowToDrawing,
  unionBounds,
} from "@/utils/drawing";
import { getCountryBounds } from "@/utils/countryBounds";
import { parseTextNumber } from "@/utils/fieldValues";
import { CoordinatesInput } from "./CoordinatesInput";
import { DrawingCoordinates } from "./DrawingCoordinates";
import { DrawingMap, DrawingMapProps } from "./DrawingMap";
import { DrawingToolbar } from "./DrawingToolbar";
import { HowToDraw } from "./HowToDraw";
import { MyLocationButton, MyLocationNotice } from "./MyLocation";
import { ManualFarmFields } from "./ManualFarmFields";
import { ModalHeader } from "@/components/reusable/Modals/ModalHeader";
import { MODAL_PAPER } from "@/components/reusable/Modals/modalStyles";
import { PRIMARY_BUTTON, TEXT_BUTTON } from "./manualFarmStyles";
import {
  emptyValues,
  fieldLabel,
  missingFields,
  positiveNumberError,
  rowToValues,
} from "./ManualFarmModalForm";
import { FONT_SIZE } from "@/config/typeScale";
import { useFarmDrawing } from "./useFarmDrawing";
import { useManualFarmForm } from "./useManualFarmForm";
import { useMyLocation } from "./useMyLocation";

interface ManualFarmModalProps {
  open: boolean;
  // The selected country (ISO alpha-2): the map opens on it
  country: string | null;
  // Edit mode when given
  initialRow?: FarmRow | null;
  // The farms already listed: the map opens on them and draws them as outlines
  referenceRows?: FarmRow[];
  onCancel: () => void;
  // A validated row
  onSave: (row: FarmRow) => void;
}

// A good fix doesn't zoom closer than 300 m across, about the "Go" zoom
const MIN_LOCATION_RADIUS = 150;

// The API's default for a point without an area (FarmDefaults.DEFAULT_POINT_AREA_HECTARES):
// the circle shows it until the field has a valid area
const DEFAULT_POINT_AREA_HECTARES = 4;

/**
 * Adds a farm by drawing it on a satellite map (a polygon with one or several
 * parts, or a point with its area) and filling in the template's fields. The
 * values live only while the modal is open: its content mounts on open.
 */
export const ManualFarmModal: React.FC<ManualFarmModalProps> = ({
  open,
  onCancel,
  ...props
}) => {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  // Google Maps measures its container when it mounts: only after the Dialog opened
  const [mapReady, setMapReady] = useState(false);
  const subtitleId = useId();

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      aria-describedby={subtitleId}
      fullWidth
      maxWidth="lg"
      fullScreen={fullScreen}
      // Top-aligned: a centered Dialog would move the map as its content grows
      sx={{ "& .MuiDialog-container": { alignItems: "flex-start" } }}
      slotProps={{
        paper: { sx: fullScreen ? undefined : MODAL_PAPER },
        transition: {
          onEntered: () => setMapReady(true),
          onExited: () => setMapReady(false),
        },
      }}
    >
      <ManualFarmModalContent
        mapReady={mapReady}
        subtitleId={subtitleId}
        fullScreen={fullScreen}
        onCancel={onCancel}
        {...props}
      />
    </Dialog>
  );
};

const MissingLine: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
    <InfoOutlinedIcon aria-hidden sx={{ fontSize: FONT_SIZE.md }} />
    {children}
  </Box>
);

const ManualFarmModalContent: React.FC<
  Omit<ManualFarmModalProps, "open"> & {
    mapReady: boolean;
    subtitleId: string;
    fullScreen: boolean;
  }
> = ({
  country,
  initialRow,
  referenceRows = [],
  onCancel,
  onSave,
  mapReady,
  subtitleId,
  fullScreen,
}) => {
  const touch = useTouchScreen();
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const editing = !!initialRow;

  // The listed farm, read once when the modal opens
  const [initial] = useState(() => {
    const rowDrawing = initialRow ? farmRowToDrawing(initialRow) : null;
    return {
      values: initialRow ? rowToValues(initialRow, language) : emptyValues(),
      drawing: rowDrawing?.editable ? rowDrawing.drawing : null,
      notEditable:
        rowDrawing && !rowDrawing.editable ? rowDrawing.reason : null,
    };
  });
  const phoneSteps = fullScreen;
  const [step, setStep] = useState<"draw" | "data">(() =>
    initial.drawing ? "data" : "draw"
  );
  const farm = useFarmDrawing(initial.drawing);
  const { fields } = useUploadFields();
  const form = useManualFarmForm(initial.values, fields);
  // "How to draw?" opens a larger animation on demand
  const [howToOpen, setHowToOpen] = useState(false);
  const [focus, setFocus] = useState<DrawingMapProps["focus"]>(null);
  const { drawing, polygon } = farm;
  const myLocation = useMyLocation();
  const location =
    myLocation.state.status === "found" ? myLocation.state.location : null;
  // The position only moves the map: it never touches the drawing
  const goToMyLocation = () =>
    myLocation.locate(({ center, accuracy }) => {
      const bounds = drawingBounds(
        { type: "point", center },
        Math.max(accuracy, MIN_LOCATION_RADIUS)
      );
      if (bounds) setFocus({ key: Date.now(), bounds });
    });

  const area = parseTextNumber(form.values.area.trim(), language);
  const radius = areaToRadius(
    area && area > 0 ? area : DEFAULT_POINT_AREA_HECTARES
  );
  // The listed farms, read once when the modal opens; a point gets the circle of its area
  const [references] = useState(() =>
    referenceRows.flatMap((row) => {
      const listed = farmRowToDrawing(row);
      if (!listed.editable) return [];
      const hectares =
        typeof row.area === "number"
          ? row.area
          : parseTextNumber(String(row.area ?? "").trim(), language);
      return [
        {
          drawing: listed.drawing,
          radius: areaToRadius(
            hectares && hectares > 0 ? hectares : DEFAULT_POINT_AREA_HECTARES
          ),
        },
      ];
    })
  );
  // Where the map opens: the farm being edited, else the listed farms, else the country
  const [initialBounds] = useState(() =>
    initial.drawing
      ? drawingBounds(initial.drawing, radius)
      : (unionBounds(
          references.map((reference) =>
            drawingBounds(reference.drawing, reference.radius)
          )
        ) ?? getCountryBounds(country))
  );
  const hasGeometry = !!drawing && !!drawingToGeometryFields(drawing);
  const missing = {
    geometry: !hasGeometry,
    fields: missingFields(form.values, farm.mode === "point", fields),
  };
  const footerId = useId();
  const missingFieldsText = t("manualFarm:missingFields", {
    fields: missing.fields
      .map((field) => fieldLabel(field, fields, t, language))
      .join(", "),
  });

  const canContinue =
    hasGeometry && (farm.mode !== "point" || !!form.values.area.trim());
  const onDrawStep = phoneSteps && step === "draw";
  const onDataStep = phoneSteps && step === "data";
  const missingArea = onDrawStep && hasGeometry && !canContinue;

  // The map mounts the first time its column is visible: the Maps API measures
  // its container once, and a hidden one has no size
  const [drawShown, setDrawShown] = useState(false);
  useEffect(() => {
    if (mapReady && (!phoneSteps || step === "draw")) setDrawShown(true);
  }, [mapReady, phoneSteps, step]);
  const showMap = mapReady && drawShown;

  const contentRef = useRef<HTMLDivElement>(null);
  const stepLabelRef = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef(step);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    if (contentRef.current) contentRef.current.scrollTop = 0;
    stepLabelRef.current?.focus();
  }, [step]);
  const stepLabel = (which: "draw" | "data") => (
    <Box
      component="h3"
      tabIndex={-1}
      ref={step === which ? stepLabelRef : undefined}
      sx={{ margin: 0, fontSize: FONT_SIZE.md, fontWeight: 700, color: FLOW_COLORS.ink }}
    >
      {t(`manualFarm:steps:${which}`)}
    </Box>
  );

  const submit = () => {
    const row = form.validate(drawing);
    if (row) onSave(row);
    // The area is asked for on the drawing step
    if (!row && phoneSteps && farm.mode === "point" && positiveNumberError(form.values.area, language)) setStep("draw");
  };
  const onContinue = () => {
    if (farm.mode === "point" && !form.validateArea()) return;
    setStep("data");
  };

  return (
    <>
      <ModalHeader
        title={editing ? t("manualFarm:editTitle") : t("manualFarm:addTitle")}
        subtitle={t(editing ? "manualFarm:editSubtitle" : "manualFarm:addSubtitle")}
        subtitleId={subtitleId}
        icon={editing ? <EditLocationAltOutlinedIcon /> : <AddLocationAltOutlinedIcon />}
        onClose={onCancel}
      />
      <DialogContent ref={contentRef} sx={{ padding: 0 }}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "minmax(0, 1fr)",
              // The map keeps the 768 px the "How to draw" GIFs were recorded at
              md: "minmax(0, 1fr) 384px",
            },
          }}
        >
          <Box
            sx={{
              display: onDataStep ? "none" : "flex",
              flexDirection: "column",
              gap: 1.5,
              minWidth: 0,
              padding: { xs: 2, md: "20px 24px 24px" },
            }}
          >
            {phoneSteps && stepLabel("draw")}
            <DrawingToolbar farm={farm} onHowTo={() => setHowToOpen(true)} />
            <Box
              sx={{
                position: "relative",
                height: { xs: "max(300px, 50svh)", sm: 300, md: 440 },
                borderRadius: "12px",
                border: `1px solid ${FLOW_COLORS.line}`,
                overflow: "hidden",
                backgroundColor: FLOW_COLORS.blue50,
              }}
            >
              {showMap && (
                <DrawingMap
                  mode={farm.mode}
                  drawing={drawing}
                  radius={radius}
                  selectedVertex={farm.selectedVertex}
                  initialBounds={initialBounds}
                  references={references}
                  focus={focus}
                  location={location}
                  onMapClick={farm.onMapClick}
                  onVertexClick={farm.onVertexClick}
                  onVertexRightClick={farm.removeVertex}
                  onPathEdit={farm.onPathEdit}
                  onPointMove={farm.movePoint}
                />
              )}
              {showMap && (
                <MyLocationButton
                  state={myLocation.state}
                  onClick={goToMyLocation}
                />
              )}
            </Box>
            <MyLocationNotice state={myLocation.state} />
            <Box
              sx={{
                display: "flex",
                alignItems: "flex-start",
                gap: 1.25,
                padding: "10px 14px",
                borderRadius: "10px",
                backgroundColor: FLOW_COLORS.blue25,
                border: `1px solid ${FLOW_COLORS.line}`,
                fontSize: 14,
                lineHeight: 1.5,
                color: FLOW_COLORS.ink2,
              }}
            >
              <TipsAndUpdatesOutlinedIcon
                aria-hidden
                sx={{ fontSize: 20, marginTop: "1px", color: FLOW_COLORS.leafDark }}
              />
              {t(
                `manualFarm:${touch ? "instructionsTouch" : "instructions"}:${farm.instructionsKey}`
              )}
            </Box>
            {initial.notEditable && !drawing && (
              <Alert severity="info" sx={{ borderRadius: "10px" }}>
                {t(`manualFarm:notEditable:${initial.notEditable}`)}
              </Alert>
            )}
            {farm.error && (
              <Alert
                severity="warning"
                onClose={farm.clearError}
                closeText={t("manualFarm:close")}
                sx={{ borderRadius: "10px" }}
              >
                {t(`manualFarm:drawingErrors:${farm.error}`)}
              </Alert>
            )}
            <CoordinatesInput
              onGo={(center) => setFocus({ center, key: Date.now() })}
              onAdd={(position) => {
                if (!farm.onMapClick(position)) return false;
                // The first one zooms in on the farm; the next ones keep the zoom
                setFocus({ center: position, key: Date.now(), keepZoom: !!drawing });
                return true;
              }}
              addDisabled={!!polygon && !polygon.open}
            />
            {drawing && (
              <DrawingCoordinates
                drawing={drawing}
                selectedVertex={farm.selectedVertex}
                onSelectVertex={farm.onVertexClick}
              />
            )}
            {phoneSteps && (
              <ManualFarmFields
                form={form}
                showArea={farm.mode === "point"}
                fields={fields}
                part="area"
              />
            )}
          </Box>
          {/* The farm's data, in a side panel that runs the content's height */}
          <Box
            sx={{
              display: onDrawStep ? "none" : undefined,
              minWidth: 0,
              padding: { xs: 2, md: "20px 24px 24px" },
              backgroundColor: FLOW_COLORS.blue25,
              // A line that takes no width, as a border would from the map
              boxShadow: {
                xs: `inset 0 1px 0 ${FLOW_COLORS.line}`,
                md: `inset 1px 0 0 ${FLOW_COLORS.line}`,
              },
            }}
          >
            {phoneSteps && (
              <Box sx={{ marginBottom: 2 }}>{stepLabel("data")}</Box>
            )}
            <ManualFarmFields
              form={form}
              showArea={farm.mode === "point"}
              fields={fields}
              part={phoneSteps ? "data" : "all"}
            />
          </Box>
        </Box>
      </DialogContent>
      <DialogActions
        disableSpacing
        sx={{
          flexWrap: "wrap",
          gap: 1,
          padding: { xs: "12px 16px", md: "14px 24px" },
          borderTop: `1px solid ${FLOW_COLORS.line}`,
        }}
      >
        <Box
          id={footerId}
          role="status"
          sx={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            gap: 0.5,
            marginRight: "auto",
            fontSize: FONT_SIZE.sm,
            color: FLOW_COLORS.muted,
          }}
        >
          {missing.geometry && !onDataStep && (
            <MissingLine>
              {t(
                polygon?.open && polygon.parts.length
                  ? "manualFarm:openRing"
                  : "manualFarm:missingGeometry"
              )}
            </MissingLine>
          )}
          {missingArea && (
            <MissingLine>
              {t("manualFarm:missingFields", {
                fields: fieldLabel("area", fields, t, language),
              })}
            </MissingLine>
          )}
          {missing.fields.length > 0 && !onDrawStep && (
            <MissingLine>
              {fullScreen ? (
                <>
                  {t("manualFarm:missingFieldsCount", {
                    count: missing.fields.length,
                  })}
                  <Box component="span" sx={VISUALLY_HIDDEN}>
                    {missingFieldsText}
                  </Box>
                </>
              ) : (
                missingFieldsText
              )}
            </MissingLine>
          )}
        </Box>
        {onDataStep ? (
          <Button
            onClick={() => setStep("draw")}
            startIcon={<ArrowBackRoundedIcon />}
            sx={{ ...TEXT_BUTTON, padding: "8px 16px" }}
          >
            {t("manualFarm:actions:backToMap")}
          </Button>
        ) : (
          <Button onClick={onCancel} sx={{ ...TEXT_BUTTON, padding: "8px 16px" }}>
            {t("manualFarm:actions:cancel")}
          </Button>
        )}
        {onDrawStep ? (
          <Button
            variant="contained"
            onClick={onContinue}
            disabled={!canContinue}
            aria-describedby={!canContinue ? footerId : undefined}
            sx={{ ...PRIMARY_BUTTON, padding: "8px 22px" }}
          >
            {t("manualFarm:actions:continue")}
          </Button>
        ) : (
          <Button
            variant="contained"
            onClick={submit}
            disabled={!hasGeometry}
            aria-describedby={
              missing.geometry || missing.fields.length > 0 ? footerId : undefined
            }
            sx={{ ...PRIMARY_BUTTON, padding: "8px 22px" }}
          >
            {editing ? t("manualFarm:actions:save") : t("manualFarm:actions:add")}
          </Button>
        )}
      </DialogActions>
      <HowToDraw open={howToOpen} onClose={() => setHowToOpen(false)} />
    </>
  );
};
