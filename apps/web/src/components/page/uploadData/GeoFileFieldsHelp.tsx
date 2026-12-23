import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@mui/material";
import React from "react";
import { useTranslation } from "react-i18next";
import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { FLOW_TABLE_COMPACT_SX, FLOW_TABLE_FRAME } from "@/components/page/flow/flowTable";
import { EudrMark } from "@/components/reusable/EudrMark";
import { BaseModal } from "@/components/reusable/BaseModal";
import { useUploadFields } from "@/hooks/useUploadFields";
import {
  geoAttributeColumns,
  geoAttributeMappings,
  geoColumnName,
} from "@/utils/geoAttributes";
import { CUSTOM_PREFIX } from "@/utils/templateHeaders";

const NOTE = { margin: 0, fontSize: 14, lineHeight: 1.5, color: FLOW_COLORS.ink2 } as const;
const CODE = { fontFamily: "monospace", fontSize: 14 } as const;

const DOCUMENT_NAMES = {
  geoFile: "documentName1…3 / documentUrl1…3",
  shapefile: "DOC1_NOM, DOC1_URL…DOC3_URL",
};

interface HelpRow {
  key: string;
  name: string;
  required: boolean;
  eudr: boolean;
  geoFile: string;
  shapefile: string;
}

interface GeoFileFieldsHelpProps {
  open: boolean;
  onClose: () => void;
}

/** The attribute names a geo file's features are read from (option 2). */
export const GeoFileFieldsHelp: React.FC<GeoFileFieldsHelpProps> = ({
  open,
  onClose,
}) => {
  const { t, i18n } = useTranslation();
  const { fields } = useUploadFields();
  const columns = geoAttributeColumns(fields);
  const hasCustomField = columns.some(({ column }) => column.startsWith(CUSTOM_PREFIX));
  const named = (column: string) => geoColumnName(column, fields, t, i18n.language);
  const rows: HelpRow[] = [
    { key: "id", name: named("id"), required: false, eudr: false, ...geoAttributeMappings.id },
    ...columns.flatMap((column): HelpRow[] => {
      if (column.column.startsWith("document") && column.column !== "documentUrl1")
        return [];
      const names =
        column.column === "documentUrl1"
          ? DOCUMENT_NAMES
          : { geoFile: column.geoFile, shapefile: column.shapefile };
      return [
        {
          key: column.column,
          name: named(column.column),
          required: column.required,
          eudr: column.eudr,
          ...names,
        },
      ];
    }),
    { key: "country", name: named("country"), required: false, eudr: false, ...geoAttributeMappings.country },
  ];

  return (
    <BaseModal
      isOpen={open}
      handleClose={onClose}
      title={t("common:geoFile:help:title")}
      icon={<TableChartOutlinedIcon />}
      // Closed from the heading's X: a second "Cerrar" would repeat it
      maxWidth="md"
    >
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <Box component="p" sx={NOTE}>
          {t("common:geoFile:help:intro")}
        </Box>
        <Box sx={{ ...FLOW_TABLE_FRAME, ...FLOW_TABLE_COMPACT_SX }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{t("common:geoFile:help:field")}</TableCell>
                <TableCell>{t("common:geoFile:help:geoFile")}</TableCell>
                <TableCell>{t("common:geoFile:help:shapefile")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.key}>
                  <TableCell>
                    {row.name}
                    {row.required && " *"}
                    {row.eudr && <EudrMark />}
                  </TableCell>
                  <TableCell sx={CODE}>{row.geoFile}</TableCell>
                  <TableCell sx={CODE}>{row.shapefile}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
        <Box component="p" sx={NOTE}>
          {t("common:geoFile:help:mandatory")}
        </Box>
        <Box component="p" sx={NOTE}>
          {t("common:geoFile:help:eudr")}
        </Box>
        <Box component="p" sx={NOTE}>
          {t("common:geoFile:help:notes")}
        </Box>
        {hasCustomField && (
          <Box component="p" sx={NOTE}>
            {t("common:geoFile:help:customNote")}
          </Box>
        )}
      </Box>
    </BaseModal>
  );
};
