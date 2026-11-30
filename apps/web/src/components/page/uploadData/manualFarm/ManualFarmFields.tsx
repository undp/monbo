"use client";

import React, { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  IconButton,
  MenuItem,
  TextField,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import {
  FieldName,
  MANDATORY_FIELDS,
  MAX_DOCUMENTS,
  QUANTITY_UNITS,
  TextField as TextFieldName,
  unitChoiceOf,
} from "./ManualFarmModalForm";
import { FIELD } from "@/components/reusable/inputs/fieldStyles";
import { EYEBROW } from "./manualFarmStyles";
import { ManualFarmForm } from "./useManualFarmForm";

const GROUP = { display: "flex", flexDirection: "column", gap: 1.75 } as const;

/** The farm's data, the template's fields: the mandatory ones, then the optional
 * ones and up to 3 documents. A point farm also asks for its area. */
export const ManualFarmFields: React.FC<{
  form: ManualFarmForm;
  showArea: boolean;
}> = ({ form, showArea }) => {
  const { t } = useTranslation();
  const { values, fieldErrors, rowErrors } = form;
  const mandatoryId = useId();
  const optionalId = useId();
  // The unit select's choice: "Otra" keeps its text field while the text is empty
  const [unitChoice, setUnitChoice] = useState(() =>
    unitChoiceOf(values.productionQuantityUnit)
  );
  const cropOptions = [
    "cocoa",
    "coffee",
    "oilPalm",
    "soy",
    "rubber",
    "wood",
    "cattle",
  ].map((crop) => t(`manualFarm:crops:${crop}`));

  const errorText = (field: FieldName) => {
    const error = fieldErrors[field];
    return error ? t(`manualFarm:fieldErrors:${error}`) : undefined;
  };

  const textField = (
    field: TextFieldName,
    extra?: Partial<React.ComponentProps<typeof TextField>>
  ) => (
    <TextField
      key={field}
      name={field}
      label={t(`manualFarm:fields:${field}`)}
      value={values[field]}
      onChange={(event) => form.setField(field, event.target.value)}
      required={(MANDATORY_FIELDS as readonly string[]).includes(field)}
      error={!!fieldErrors[field]}
      helperText={errorText(field)}
      size="small"
      fullWidth
      {...extra}
      // Every label sits above its field, as the date's does
      slotProps={{ ...extra?.slotProps, inputLabel: { shrink: true } }}
      // A field's own sx adds to the shared look (MUI's array form)
      sx={[FIELD, ...(Array.isArray(extra?.sx) ? extra.sx : [extra?.sx])]}
    />
  );
  const decimal = { slotProps: { htmlInput: { inputMode: "decimal" } } } as const;

  const pickUnit = (choice: string) => {
    setUnitChoice(choice);
    form.setField("productionQuantityUnit", choice === "other" ? "" : choice);
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
      <Box component="section" aria-labelledby={mandatoryId} sx={GROUP}>
        <Box component="h3" id={mandatoryId} sx={EYEBROW}>
          {t("manualFarm:fields:mandatoryTitle")}
        </Box>
        {textField("producerName")}
        {textField("productionDate", { type: "date" })}
        {textField("productionDateEnd", { type: "date" })}
        {textField("productionQuantity", {
          ...decimal,
          onChange: (event) =>
            form.setField(
              "productionQuantity",
              event.target.value.replace(/[^\d.,\s]/g, "")
            ),
        })}
        {textField("productionQuantityUnit", {
          select: true,
          value: unitChoice,
          onChange: (event) => pickUnit(event.target.value),
          // The error belongs to the text field once "Otra" is picked
          error: unitChoice !== "other" && !!fieldErrors.productionQuantityUnit,
          helperText:
            unitChoice !== "other"
              ? errorText("productionQuantityUnit")
              : undefined,
          children: [...QUANTITY_UNITS, "other"].map((unit) => (
            <MenuItem key={unit} value={unit}>
              {t(`manualFarm:fields:unitOptions:${unit}`)}
            </MenuItem>
          )),
        })}
        {unitChoice === "other" && (
          <TextField
            name="otherUnit"
            label={t("manualFarm:fields:otherUnit")}
            value={values.productionQuantityUnit}
            onChange={(event) =>
              form.setField("productionQuantityUnit", event.target.value)
            }
            required
            error={!!fieldErrors.productionQuantityUnit}
            helperText={errorText("productionQuantityUnit")}
            size="small"
            fullWidth
            slotProps={{ inputLabel: { shrink: true } }}
            sx={FIELD}
          />
        )}
        <Autocomplete
          freeSolo
          options={cropOptions}
          inputValue={values.cropType}
          onInputChange={(_, value) => form.setField("cropType", value)}
          renderInput={(params) => (
            <TextField
              {...params}
              name="cropType"
              label={t("manualFarm:fields:cropType")}
              required
              error={!!fieldErrors.cropType}
              helperText={errorText("cropType")}
              slotProps={{
                input: params.InputProps,
                htmlInput: params.inputProps,
                inputLabel: { ...params.InputLabelProps, shrink: true },
              }}
              sx={FIELD}
            />
          )}
          size="small"
          fullWidth
        />
        {showArea && textField("area", { required: true, ...decimal })}
      </Box>

      <Box component="section" aria-labelledby={optionalId} sx={GROUP}>
        <Box component="h3" id={optionalId} sx={EYEBROW}>
          {t("manualFarm:fields:optionalTitle")}
        </Box>
        {textField("id")}
        {textField("region")}
        {textField("association")}
        {values.documents.map((document, index) => (
          // A document's name and link, as one card with its remove button
          <Box
            key={index}
            sx={{
              display: "flex",
              gap: 0.5,
              alignItems: "flex-start",
              padding: "12px 6px 12px 12px",
              borderRadius: "12px",
              border: `1px solid ${FLOW_COLORS.line}`,
              backgroundColor: FLOW_COLORS.white,
            }}
          >
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25, flex: 1, minWidth: 0 }}>
              <TextField
                label={t("manualFarm:fields:documentName", { number: index + 1 })}
                value={document.name}
                onChange={(event) =>
                  form.setDocument(index, "name", event.target.value)
                }
                size="small"
                fullWidth
                sx={FIELD}
              />
              <TextField
                label={t("manualFarm:fields:documentUrl", { number: index + 1 })}
                value={document.url}
                onChange={(event) =>
                  form.setDocument(index, "url", event.target.value)
                }
                error={!!fieldErrors[`documentUrl.${index}`]}
                helperText={errorText(`documentUrl.${index}`)}
                size="small"
                fullWidth
                slotProps={{ htmlInput: { inputMode: "url" } }}
                sx={FIELD}
              />
            </Box>
            <IconButton
              aria-label={t("manualFarm:actions:removeDocument")}
              onClick={() => form.removeDocument(index)}
              sx={{ color: FLOW_COLORS.muted, "&:hover": { color: FLOW_COLORS.bad } }}
            >
              <DeleteOutlineIcon />
            </IconButton>
          </Box>
        ))}
        {values.documents.length < MAX_DOCUMENTS && (
          <Button
            startIcon={<AddIcon />}
            onClick={form.addDocument}
            sx={{
              alignSelf: "flex-start",
              textTransform: "none",
              fontSize: 14,
              fontWeight: 600,
              color: FLOW_COLORS.blue,
              borderRadius: "10px",
            }}
          >
            {t("manualFarm:actions:addDocument")}
          </Button>
        )}
      </Box>
      {rowErrors.length > 0 && (
        <Alert severity="error" sx={{ borderRadius: "10px" }}>
          {rowErrors.map((message) => (
            <div key={message}>{message}</div>
          ))}
        </Alert>
      )}
    </Box>
  );
};
