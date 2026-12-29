"use client";

import React, { useContext, useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  CircularProgress,
  Divider,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined";
import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
import MapOutlinedIcon from "@mui/icons-material/MapOutlined";
import PentagonOutlinedIcon from "@mui/icons-material/PentagonOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { Accept } from "react-dropzone";
import { useTranslation } from "react-i18next";
import { DropZone } from "@/components/reusable/DropZone";
import { ActionModal } from "@/components/reusable/Modals/ActionModal";
import { RemoveButton } from "@/components/reusable/RemoveButton";
import { Text } from "@/components/reusable/Text";
import { StepFooter } from "@/components/page/flow/StepFooter";
import { FlowSection } from "@/components/page/flow/FlowSection";
import { SummaryStat } from "@/components/page/flow/SummaryStat";
import {
  FLOW_COLORS,
} from "@/components/page/flow/flowStyles";
import { getUploadExamples } from "@/config/uploadExamples";
import { useUploadFields } from "@/hooks/useUploadFields";
import { SnackbarContext } from "@/context/SnackbarContext";
import { FarmRow } from "@/interfaces/FarmRow";
import { getCountryName } from "@/utils/countries";
import { shapefileExampleUploads } from "@/utils/countryFiles";
import { AS_TEXT } from "@/utils/asText";
import { revealElement } from "@/utils/scroll";
import { notifyUploadErrors } from "@/utils/uploadErrors";
import { EXCEL_ACCEPT, UPLOAD_FILE_ACCEPT } from "@/utils/geoFile";
import {
  ManualSource,
  UploadSource,
  canAttachExcel,
  collectUpload,
  isUploadable,
  rowCounts,
  sourceLabel,
  sourceRows,
  uploadSummary,
  uploadSummaryText,
} from "@/utils/uploadSources";
import { DrawArea } from "./DrawArea";
import { GeoFileFieldsHelp } from "./GeoFileFieldsHelp";
import { HowToSteps } from "./HowToSteps";
import { ManualFarmModal } from "./manualFarm/ManualFarmModal";
import { MethodButton } from "./MethodButton";
import { PairDropZone } from "./PairDropZone";
import { ReportTypeSelect } from "./ReportTypeSelect";
import { ReportTypeSection } from "./ReportTypeSection";
import { SourceBlock, sourceBlockId } from "./SourceBlock";
import { HowToLink } from "./uploadStepStyles";
import { UploadSourcesState } from "./useUploadSources";

const EXCEL_EXTENSIONS = Object.values(EXCEL_ACCEPT).flat().join(",");
// Geo files only: the Excel types taken out of the step's full list
const GEO_ACCEPT: Accept = Object.fromEntries(
  Object.entries(UPLOAD_FILE_ACCEPT).filter(([type]) => !(type in EXCEL_ACCEPT))
);

type Method = "excel" | "geoData" | "geoExcel" | "manual";

const METHODS: { key: Method; icon: React.ReactNode; steps: number }[] = [
  { key: "excel", icon: <TableChartOutlinedIcon fontSize="small" />, steps: 3 },
  { key: "geoData", icon: <MapOutlinedIcon fontSize="small" />, steps: 2 },
  { key: "geoExcel", icon: <DescriptionOutlinedIcon fontSize="small" />, steps: 3 },
  { key: "manual", icon: <EditOutlinedIcon fontSize="small" />, steps: 2 },
];

/** The method a listed source came from: a geo file with its Excel is option 3. */
const methodOf = (source: UploadSource): Method => {
  if (source.kind === "excel") return "excel";
  if (source.kind === "manual") return "manual";
  return source.excel ? "geoExcel" : "geoData";
};

/** Every listed farm of every source but the drawn one being edited. */
const referenceRowsFor = (
  sources: UploadSource[],
  editingKey: string | undefined
): FarmRow[] =>
  sources
    .filter((source) => source.key !== editingKey)
    .flatMap((source) => sourceRows(source));

/** The line a drop zone shows under its call to action for the last drop. */
const DropSummary: React.FC<{ text: string; valid: boolean }> = ({ text, valid }) => (
  <Box
    role="status"
    sx={{
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 0.75,
      fontSize: 14,
      fontWeight: 700,
      wordBreak: "break-word",
      color: valid ? FLOW_COLORS.ok : FLOW_COLORS.warn,
    }}
  >
    {valid ? (
      <CheckCircleRoundedIcon aria-hidden sx={{ fontSize: 20 }} />
    ) : (
      <WarningAmberRoundedIcon aria-hidden sx={{ fontSize: 20 }} />
    )}
    {text}
  </Box>
);

/** The line under method 1's drop zone for an Excel without coordinates, with the
 * button that takes it to method 3. */
const WithoutCoordinatesLine: React.FC<{
  name: string;
  disabled?: boolean;
  onMove: () => void;
}> = ({ name, disabled, onMove }) => {
  const { t } = useTranslation();
  return (
    <Box
      role="status"
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexWrap: "wrap",
        gap: 0.75,
        fontSize: 14,
        fontWeight: 700,
        wordBreak: "break-word",
        color: FLOW_COLORS.warn,
      }}
    >
      <WarningAmberRoundedIcon aria-hidden sx={{ fontSize: 20 }} />
      {t("common:farmsUpload:cards:excel:withoutCoordinates", { name, ...AS_TEXT })}
      <Button size="small" variant="text" disabled={disabled} onClick={onMove}>
        {t("common:farmsUpload:cards:excel:useInGeoExcel")}
      </Button>
    </Box>
  );
};

interface FarmsUploadStepProps {
  upload: UploadSourcesState;
  country: string | null;
  /** The step's button, e.g. "Validate polygons" */
  submitLabel: string;
  onSubmit: (rows: FarmRow[]) => void;
  disabled?: boolean;
  /**
   * "page": the methods and the list as two cards, and the step footer with
   * the counts and the button (both stages' upload pages). "embedded": all of it
   * inside the card of a page that has its own bar.
   */
  variant?: "page" | "embedded";
}

/**
 * The upload step: the ways to add farms (the Excel template, a geo file with the
 * data, a geo file with its Excel, drawing on the map), one at a time with its
 * steps and its control, and the list of what will be uploaded. Nothing is sent
 * until the user presses the step's button.
 */
export const FarmsUploadStep: React.FC<FarmsUploadStepProps> = ({
  upload,
  country,
  submitLabel,
  onSubmit,
  disabled,
  variant = "embedded",
}) => {
  const { t, i18n } = useTranslation();
  const { openSnackbar } = useContext(SnackbarContext);
  const { fields } = useUploadFields();
  const theme = useTheme();
  const isPhone = useMediaQuery(theme.breakpoints.down("sm"));
  // On a phone the owner is likely on the farm: drawing comes first
  const methods = isPhone
    ? [...METHODS].sort(
        (a, b) => Number(b.key === "manual") - Number(a.key === "manual")
      )
    : METHODS;
  // Until the user chooses or uses one, the first one shown; then it survives a
  // change of width
  const [chosen, setMethod] = useState<Method | null>(null);
  const method = chosen ?? methods[0].key;
  const [manualFarm, setManualFarm] = useState<{
    open: boolean;
    editing: ManualSource | null;
  }>({ open: false, editing: null });
  const [fieldsHelpOpen, setFieldsHelpOpen] = useState(false);
  // Option 3: its two files, until both are there
  const [pairGeo, setPairGeo] = useState<File | null>(null);
  const [pairExcel, setPairExcel] = useState<File | null>(null);
  // The files the last drop listed, and the method that got them
  const [lastDrop, setLastDrop] = useState<{ method: Method; keys: string[] } | null>(
    null
  );
  // The Excel files without coordinates the last drop on method 1 left out
  const [excelWithoutCoordinates, setExcelWithoutCoordinates] = useState<File[]>([]);
  const [confirmRemoveAll, setConfirmRemoveAll] = useState(false);
  // The lines belong to the country they were read for
  const [linesCountry, setLinesCountry] = useState(country);
  if (linesCountry !== country) {
    setLinesCountry(country);
    setExcelWithoutCoordinates([]);
  }
  const excelInput = useRef<HTMLInputElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const attachingTo = useRef<UploadSource | null>(null);

  const { sources, reading, addGeoFileWithExcel } = upload;
  const summary = uploadSummary(sources);
  const canSubmit =
    !disabled && !reading && sources.length > 0 && sources.every(isUploadable);
  const footerReason =
    sources.length === 0 && !reading
      ? t("common:farmsUpload:summary:emptyReason")
      : summary.sourcesWithProblems > 0
        ? t("common:farmsUpload:summary:sourcesWithProblems", {
            count: summary.sourcesWithProblems,
          })
        : null;
  const examples = getUploadExamples(i18n.language);
  const shapefileUploads = fields !== null && shapefileExampleUploads(fields);
  const shapefileNote =
    fields !== null && !shapefileUploads
      ? t("common:farmsUpload:cards:geoData:shapefileExampleHidden", {
          country: country
            ? (getCountryName(country, i18n.language === "en" ? "en" : "es") ??
              country)
            : "",
        })
      : undefined;
  const countsByMethod = (key: Method) =>
    rowCounts(sources.filter((source) => methodOf(source) === key));
  const dropTexts = {
    inactiveDragzoneCallToAction: t("common:farmsUpload:dropTitle"),
    activeDragzoneCallToAction: t("common:farmsUpload:dropzoneActive"),
    text: t("common:farmsUpload:browsePrefix"),
    buttonText: t("common:farmsUpload:browse"),
  };

  const remember = (key: Method) => (keys: string[]) => {
    if (keys.length > 0) setLastDrop({ method: key, keys });
  };

  // Once the drop is read and its blocks are drawn, the page goes to the first one
  useEffect(() => {
    if (!lastDrop) return;
    const block = document.getElementById(sourceBlockId(lastDrop.keys[0]));
    if (block) revealElement(block);
  }, [lastDrop]);

  const dropSummary = (key: Method): React.ReactNode => {
    if (lastDrop?.method !== key) return null;
    const dropped = sources.filter((source) => lastDrop.keys.includes(source.key));
    if (dropped.length === 0) return null;
    const { listed, valid } = rowCounts(dropped);
    const text = [
      dropped.length === 1
        ? sourceLabel(dropped[0], t)
        : t("common:farmsUpload:fileCount", { count: dropped.length }),
      valid === listed
        ? t("common:farmsUpload:farmCount", { count: listed })
        : t("common:farmsUpload:validOfLoaded", { valid, count: listed }),
    ].join(" · ");
    return <DropSummary text={text} valid={valid === listed} />;
  };

  /** Option 3: once both files are there, they go to the list as one source. */
  const choosePairFile = (kind: "geo" | "excel", file: File | null) => {
    const geo = kind === "geo" ? file : pairGeo;
    const excel = kind === "excel" ? file : pairExcel;
    if (geo && excel) {
      void addGeoFileWithExcel(geo, excel).then(remember("geoExcel"));
      setPairGeo(null);
      setPairExcel(null);
      return;
    }
    setPairGeo(geo);
    setPairExcel(excel);
  };

  /** Takes an Excel without coordinates from method 1 to method 3's Excel zone. */
  const moveToGeoExcel = (moved: File) => {
    setExcelWithoutCoordinates((current) => current.filter((item) => item !== moved));
    setMethod("geoExcel");
    groupRef.current
      ?.querySelectorAll<HTMLElement>('[role="radio"]')
      [methods.findIndex(({ key }) => key === "geoExcel")]?.focus();
    choosePairFile("excel", moved);
  };

  const submit = () => {
    const { rows, errorMessages } = collectUpload(sources, t);
    if (errorMessages.length > 0) {
      notifyUploadErrors(openSnackbar, errorMessages, t);
      return;
    }
    onSubmit(rows);
  };

  const chooseExcelFor = (source: UploadSource) => {
    attachingTo.current = source;
    excelInput.current?.click();
  };

  const onExcelChosen = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    const source = attachingTo.current;
    event.target.value = "";
    if (file && source && canAttachExcel(source)) upload.attach(source, file);
  };

  const links: Record<Method, HowToLink[]> = {
    excel: [
      { label: t("common:farmsUpload:cards:template"), file: "template" },
      { label: t("common:farmsUpload:cards:example"), file: "example" },
    ],
    geoData: [
      { label: t("common:farmsUpload:cards:exampleGeojson"), file: "exampleGeojson" },
      ...(shapefileUploads
        ? [
            {
              label: t("common:farmsUpload:cards:exampleShapefile"),
              href: examples.shapefile,
            },
          ]
        : []),
    ],
    geoExcel: [
      { label: t("common:farmsUpload:cards:template"), file: "templateGeo" },
      { label: t("common:farmsUpload:cards:exampleKml"), href: examples.kml },
      { label: t("common:farmsUpload:cards:exampleExcel"), file: "exampleGeo" },
    ],
    manual: [],
  };

  const controls: Record<Method, React.ReactNode> = {
    excel: (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1, flexGrow: 1 }}>
        <DropZone
          appearance="flow"
          multiple
          disabled={disabled}
          onDrop={(files) => {
            setMethod("excel");
            void upload.addExcelFiles(files).then(({ added, withoutCoordinates }) => {
              remember("excel")(added);
              setExcelWithoutCoordinates(withoutCoordinates);
            });
          }}
          summary={dropSummary("excel")}
          accept={EXCEL_ACCEPT}
          invalidTypeMessage={t("common:farmsUpload:cards:excel:wrongType")}
          texts={{
            ...dropTexts,
            allowedExtensions: t("common:farmsUpload:cards:excel:extensions"),
          }}
        />
        {excelWithoutCoordinates.map((file, index) => (
          <WithoutCoordinatesLine
            key={index}
            name={file.name}
            disabled={disabled}
            onMove={() => moveToGeoExcel(file)}
          />
        ))}
      </Box>
    ),
    geoData: (
      <DropZone
        appearance="flow"
        multiple
        disabled={disabled}
        onDrop={(files) => void upload.addGeoFiles(files).then(remember("geoData"))}
        summary={dropSummary("geoData")}
        accept={GEO_ACCEPT}
        invalidTypeMessage={t("common:farmsUpload:cards:geoData:wrongType")}
        texts={{
          ...dropTexts,
          allowedExtensions: t("common:farmsUpload:cards:geoData:extensions"),
        }}
      />
    ),
    geoExcel: (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1, flexGrow: 1 }}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
            gap: 1.5,
            flexGrow: 1,
          }}
        >
          <PairDropZone
            file={pairGeo}
            onFile={(file) => choosePairFile("geo", file)}
            accept={GEO_ACCEPT}
            disabled={disabled}
            title={t("common:farmsUpload:cards:geoExcel:geoDrop")}
            extensions={t("common:farmsUpload:cards:geoExcel:geoExtensions")}
            invalidTypeMessage={t("common:farmsUpload:cards:geoExcel:wrongGeoType")}
          />
          <PairDropZone
            file={pairExcel}
            onFile={(file) => choosePairFile("excel", file)}
            accept={EXCEL_ACCEPT}
            disabled={disabled}
            title={t("common:farmsUpload:cards:geoExcel:excelDrop")}
            extensions={t("common:farmsUpload:cards:geoExcel:excelExtensions")}
            invalidTypeMessage={t("common:farmsUpload:cards:geoExcel:wrongExcelType")}
          />
        </Box>
        {pairGeo || pairExcel ? (
          <Text variant="body2" color="secondary">
            {t(
              pairGeo
                ? "common:farmsUpload:cards:geoExcel:waitingExcel"
                : "common:farmsUpload:cards:geoExcel:waitingGeo"
            )}
          </Text>
        ) : (
          dropSummary("geoExcel")
        )}
      </Box>
    ),
    manual: (
      <DrawArea
        disabled={disabled}
        onClick={() => {
          setMethod("manual");
          setManualFarm({ open: true, editing: null });
        }}
      />
    ),
  };

  const current = methods.find(({ key }) => key === method) ?? methods[0];
  const methodKey = `common:farmsUpload:cards:${method}`;

  const handleMethodKeyDown = (event: React.KeyboardEvent) => {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (step === 0) return;
    event.preventDefault();
    const index = methods.findIndex(({ key }) => key === method);
    const next = (index + step + methods.length) % methods.length;
    setMethod(methods[next].key);
    groupRef.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  };

  const picker = (
    <Box sx={{ opacity: disabled ? 0.5 : 1 }}>
      <Box
        ref={groupRef}
        role="radiogroup"
        aria-label={t("common:farmsUpload:methodsTitle")}
        onKeyDown={handleMethodKeyDown}
        sx={{
          display: "grid",
          gap: 1.5,
          gridTemplateColumns: {
            xs: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(4, minmax(0, 1fr))",
          },
        }}
      >
        {methods.map(({ key, icon }) => {
          const counts = countsByMethod(key);
          return (
            <MethodButton
              key={key}
              icon={icon}
              title={t(`common:farmsUpload:cards:${key}:title`)}
              description={t(`common:farmsUpload:cards:${key}:when`)}
              loaded={counts.listed}
              valid={counts.valid}
              selected={key === method}
              compact={isPhone}
              onClick={() => setMethod(key)}
            />
          );
        })}
      </Box>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "1fr 1.25fr" },
          gap: "22px",
          marginTop: 2,
          padding: "18px",
          borderRadius: "12px",
          backgroundColor: FLOW_COLORS.blue25,
          border: `1px solid ${FLOW_COLORS.line}`,
        }}
      >
        <HowToSteps
          steps={Array.from({ length: current.steps }, (_, index) =>
            t(`${methodKey}:steps:${index + 1}`)
          )}
          links={links[method]}
          note={method === "geoData" ? shapefileNote : undefined}
          onFieldsHelp={method === "geoData" ? () => setFieldsHelpOpen(true) : undefined}
        />
        <Box sx={{ display: "flex", minWidth: 0 }}>{controls[method]}</Box>
      </Box>
    </Box>
  );

  const removeEverything = () => {
    setExcelWithoutCoordinates([]);
    upload.removeAll();
  };

  const askRemoveAll = () =>
    sources.length > 1 ? setConfirmRemoveAll(true) : removeEverything();

  const removeAll =
    sources.length > 0 ? (
      <RemoveButton onClick={askRemoveAll}>
        {t("common:farmsUpload:removeAll")}
      </RemoveButton>
    ) : null;

  const fileSources = sources.filter(
    (source): source is Exclude<UploadSource, ManualSource> =>
      source.kind !== "manual"
  );

  const drawnSources = sources.filter(
    (source): source is ManualSource => source.kind === "manual"
  );
  const editManual = (source: ManualSource) =>
    setManualFarm({ open: true, editing: source });

  const list =
    sources.length === 0 && !reading ? (
      <Box
        sx={{
          padding: "34px",
          textAlign: "center",
          color: FLOW_COLORS.muted,
          fontSize: 14,
          border: `1.5px dashed ${FLOW_COLORS.line}`,
          borderRadius: "12px",
        }}
      >
        {t("common:farmsUpload:emptyHint")}
      </Box>
    ) : (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {fileSources.map((source) => (
          <SourceBlock
            key={source.key}
            kind="file"
            source={source}
            onRemove={() => upload.remove(source)}
            onAttachExcel={() => chooseExcelFor(source)}
            onDetachExcel={() => canAttachExcel(source) && upload.detach(source)}
            onRemoveRow={upload.removeRow}
            onEdit={editManual}
          />
        ))}
        {drawnSources.length > 0 && (
          <SourceBlock
            kind="drawn"
            sources={drawnSources}
            onRemoveRow={upload.removeRow}
            onEdit={editManual}
          />
        )}
        {reading && (
          <Box
            role="status"
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.25,
              fontSize: 14,
              color: FLOW_COLORS.ink2,
            }}
          >
            <CircularProgress size={18} />
            {t("common:farmsUpload:reading")}
          </Box>
        )}
      </Box>
    );

  const listSubtitle =
    sources.length > 0
      ? uploadSummaryText(summary, t)
      : t("common:farmsUpload:empty");

  const hidden = (
    <>
      <input
        ref={excelInput}
        type="file"
        accept={EXCEL_EXTENSIONS}
        hidden
        onChange={onExcelChosen}
      />
      <GeoFileFieldsHelp
        open={fieldsHelpOpen}
        onClose={() => setFieldsHelpOpen(false)}
      />
      <ActionModal
        maxWidth="sm"
        icon={<WarningAmberRoundedIcon />}
        tone="warn"
        isOpen={confirmRemoveAll}
        handleClose={() => setConfirmRemoveAll(false)}
        title={t("common:farmsUpload:removeAllConfirm:title")}
        description={t("common:farmsUpload:removeAllConfirm:description", {
          count: sources.length,
        })}
        actions={[
          {
            title: t("common:farmsUpload:removeAllConfirm:cancel"),
            handler: () => setConfirmRemoveAll(false),
            variant: "outlined",
          },
          {
            title: t("common:farmsUpload:removeAllConfirm:confirm"),
            handler: () => {
              setConfirmRemoveAll(false);
              removeEverything();
            },
            variant: "contained",
            color: "error",
          },
        ]}
      />
      {manualFarm.open && (
        <ManualFarmModal
          open={manualFarm.open}
          country={country}
          initialRow={manualFarm.editing?.row ?? null}
          referenceRows={referenceRowsFor(sources, manualFarm.editing?.key)}
          onCancel={() => setManualFarm({ open: false, editing: null })}
          onSave={(row) => {
            upload.saveManual(row, manualFarm.editing?.key);
            setManualFarm({ open: false, editing: null });
          }}
        />
      )}
    </>
  );

  if (variant === "page")
    return (
      <>
        <ReportTypeSection disabled={disabled} />
        <FlowSection
          title={t("common:farmsUpload:methodsTitle")}
          subtitle={t("common:farmsUpload:methodsSubtitle")}
          icon={<FileUploadOutlinedIcon />}
        >
          {picker}
        </FlowSection>
        <FlowSection
          title={t("common:farmsUpload:listTitle")}
          subtitle={listSubtitle}
          icon={<PentagonOutlinedIcon />}
          action={removeAll}
        >
          {list}
        </FlowSection>
        <StepFooter
          label={t("flow:stepFooter.label")}
          counters={
            <>
              <SummaryStat
                icon={<PentagonOutlinedIcon fontSize="small" />}
                count={summary.polygons}
                label={t("common:farmsUpload:summary:polygonsLabel", {
                  count: summary.polygons,
                })}
              />
              <SummaryStat
                icon={<PlaceOutlinedIcon fontSize="small" />}
                count={summary.points}
                label={t("common:farmsUpload:summary:pointsLabel", {
                  count: summary.points,
                })}
              />
            </>
          }
          reason={footerReason}
          primary={{
            label: submitLabel,
            onClick: submit,
            disabled: !canSubmit,
            icon: "forward",
          }}
        />
        {hidden}
      </>
    );

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2, flexGrow: 1 }}>
      <ReportTypeSelect disabled={disabled} />
      {picker}
      <Box>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            flexWrap: "wrap",
            marginBottom: 1,
          }}
        >
          <Text variant="body1" bold>
            {t("common:farmsUpload:listTitle")}
          </Text>
          <Text variant="body2" color="secondary">
            {listSubtitle}
          </Text>
          {removeAll && <Box sx={{ marginLeft: "auto" }}>{removeAll}</Box>}
        </Box>
        {list}
      </Box>
      <Divider />
      <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
        <Button variant="contained" onClick={submit} disabled={!canSubmit}>
          {summary.farms > 0
            ? t("common:farmsUpload:submitCount", {
                label: submitLabel,
                count: summary.farms,
              })
            : submitLabel}
        </Button>
      </Box>
      {hidden}
    </Box>
  );
};
