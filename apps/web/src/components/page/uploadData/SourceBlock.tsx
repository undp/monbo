"use client";

import { useId, useState } from "react";
import { Box } from "@mui/material";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import { useTranslation } from "react-i18next";
import { APP_HEADER_HEIGHT } from "@/components/page/flow/flowLayoutSizes";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import {
  ManualSource,
  UploadSource,
  sourceProblemLines,
  sourceRows,
} from "@/utils/uploadSources";
import { FarmRowsTable } from "./FarmRowsTable";
import { FileNotice } from "./FileNotice";
import { UploadErrorsPanel } from "./UploadErrorsPanel";

export const sourceBlockId = (key: string) => `upload-source-${key}`;

type SourceBlockProps = {
  onRemoveRow: (source: UploadSource, index: number) => void;
  onEdit: (source: ManualSource) => void;
} & (
  | {
      kind: "file";
      source: Exclude<UploadSource, ManualSource>;
      onRemove: () => void;
      onAttachExcel: () => void;
      onDetachExcel: () => void;
    }
  | { kind: "drawn"; sources: ManualSource[] }
);

/**
 * One unit of the upload list: a file with its header, its errors panel (when
 * open) and its own table, or the farms drawn on the map with theirs.
 */
export const SourceBlock: React.FC<SourceBlockProps> = (props) => {
  const { t } = useTranslation();
  const panelId = useId();
  const [errorsOpen, setErrorsOpen] = useState(false);
  const { onRemoveRow, onEdit } = props;

  if (props.kind === "drawn") {
    const { sources } = props;
    const farms = sources.reduce((sum, source) => sum + sourceRows(source).length, 0);
    return (
      <Box
        id={sourceBlockId("drawn")}
        role="group"
        aria-label={t("common:farmsUpload:table:drawn")}
        sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            padding: "10px 14px",
            borderRadius: "10px",
            backgroundColor: FLOW_COLORS.blue25,
            border: `1px solid ${FLOW_COLORS.line}`,
            fontSize: 14,
          }}
        >
          <EditOutlinedIcon aria-hidden sx={{ fontSize: 20, color: FLOW_COLORS.ink2 }} />
          <Box component="b" sx={{ color: FLOW_COLORS.ink }}>
            {t("common:farmsUpload:table:drawn")}
          </Box>
          <Box component="span" sx={{ color: FLOW_COLORS.ink2 }}>
            {" · "}
            {t("common:farmsUpload:farmCount", { count: farms })}
          </Box>
        </Box>
        <FarmRowsTable
          label={t("common:farmsUpload:table:drawnLabel")}
          sources={sources}
          onRemoveRow={onRemoveRow}
          onEdit={onEdit}
        />
      </Box>
    );
  }

  const { source, onRemove, onAttachExcel, onDetachExcel } = props;
  const lines = sourceProblemLines(source);
  return (
    <Box
      id={sourceBlockId(source.key)}
      role="group"
      aria-label={source.name}
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 1.25,
        scrollMarginTop: `${APP_HEADER_HEIGHT + 16}px`,
      }}
    >
      <FileNotice
        source={source}
        onRemove={onRemove}
        errorsOpen={errorsOpen}
        errorsPanelId={panelId}
        onToggleErrors={() => setErrorsOpen((open) => !open)}
        onAttachExcel={onAttachExcel}
        onDetachExcel={onDetachExcel}
      />
      {errorsOpen && lines.length > 0 && (
        <UploadErrorsPanel id={panelId} name={source.name} lines={lines} />
      )}
      <FarmRowsTable
        label={t("common:farmsUpload:table:label", {
          name: source.name,
          interpolation: { escapeValue: false },
        })}
        sources={[source]}
        onRemoveRow={onRemoveRow}
        onEdit={onEdit}
      />
    </Box>
  );
};
