"use client";

import React, { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  FormHelperText,
  IconButton,
  MenuItem,
  TextField,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { EudrMark } from "@/components/reusable/EudrMark";
import type { UploadField } from "@/interfaces/UploadField";
import {
  CoreFormField,
  customMaxLength,
  FieldName,
  fieldLabel,
  formLayout,
  FormItem,
  MAX_DOCUMENTS,
  QUANTITY_UNITS,
  TextField as TextFieldName,
  unitChoiceOf,
} from "./ManualFarmModalForm";
import { EYEBROW } from "./manualFarmStyles";
import { ManualFarmForm } from "./useManualFarmForm";

const GROUP = { display: "flex", flexDirection: "column", gap: 1.75 } as const;

/** The farm's data, the country's upload fields: the mandatory ones, then the
 * optional ones and up to 3 documents. A point farm also asks for its area. */
export const ManualFarmFields: React.FC<{
  form: ManualFarmForm;
  showArea: boolean;
  fields?: readonly UploadField[] | null;
  // On a phone the area sits with the drawing and the rest on the data step
  part?: "all" | "area" | "data";
}> = ({ form, showArea, fields = null, part = "all" }) => {
  const { t, i18n } = useTranslation();
  const layout = formLayout(fields, showArea && part !== "data");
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

  const errorText = (field: FieldName, max?: number) => {
    const error = fieldErrors[field];
    return error ? t(`manualFarm:fieldErrors:${error}`, { max }) : undefined;
  };

  const labelWithMark = (text: string, eudr: boolean) =>
    eudr ? (
      <>
        {text}
        <EudrMark />
      </>
    ) : (
      text
    );

  const textField = (
    field: TextFieldName,
    required: boolean,
    eudr: boolean,
    extra?: Partial<React.ComponentProps<typeof TextField>>
  ) => (
    <TextField
      key={field}
      name={field}
      label={labelWithMark(fieldLabel(field, fields, t, i18n.language), eudr)}
      value={values[field]}
      onChange={(event) => form.setField(field, event.target.value)}
      required={required}
      error={!!fieldErrors[field]}
      helperText={errorText(field)}
      size="small"
      fullWidth
      {...extra}
      // Every label sits above its field, as the date's does
      slotProps={{ ...extra?.slotProps, inputLabel: { shrink: true } }}
    />
  );
  const decimal = { slotProps: { htmlInput: { inputMode: "decimal" } } } as const;

  const pickUnit = (choice: string) => {
    setUnitChoice(choice);
    form.setField("productionQuantityUnit", choice === "other" ? "" : choice);
  };

  const documentsBlock = (
    <React.Fragment key="documents">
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
        {fieldErrors.documents && (
          <FormHelperText error>
            {t("manualFarm:fieldErrors:documentsRequired")}
          </FormHelperText>
        )}
    </React.Fragment>
  );

  const renderCore = (name: CoreFormField, required: boolean, eudr: boolean) => {
    switch (name) {
      case "productionDate":
      case "productionDateEnd":
        return textField(name, required, eudr, { type: "date" });
      case "productionQuantity":
        return textField(name, required, eudr, {
          ...decimal,
          onChange: (event) =>
            form.setField(
              "productionQuantity",
              event.target.value.replace(/[^\d.,\s]/g, "")
            ),
        });
      case "productionQuantityUnit":
        return (
          <React.Fragment key={name}>
            {textField(name, required, eudr, {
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
              />
            )}
          </React.Fragment>
        );
      case "cropType":
        return (
          <Autocomplete
            key={name}
            freeSolo
            options={cropOptions}
            inputValue={values.cropType}
            onInputChange={(_, value) => form.setField("cropType", value)}
            renderInput={(params) => (
              <TextField
                {...params}
                name="cropType"
                label={labelWithMark(t("manualFarm:fields:cropType"), eudr)}
                required={required}
                error={!!fieldErrors.cropType}
                helperText={errorText("cropType")}
                slotProps={{
                  input: params.InputProps,
                  htmlInput: params.inputProps,
                  inputLabel: { ...params.InputLabelProps, shrink: true },
                }}
              />
            )}
            size="small"
            fullWidth
          />
        );
      case "area":
        return textField(name, true, false, decimal);
      default:
        return textField(name, required, eudr);
    }
  };

  const renderCustom = ({ field, required, eudr }: Extract<FormItem, { kind: "custom" }>) => {
    const name = `attr.${field.id}` as const;
    const input = {
      number: { inputMode: "decimal" },
      link: { inputMode: "url" },
      text: {},
      date: {},
    }[field.type] as React.HTMLAttributes<HTMLInputElement>;
    return (
      <TextField
        key={name}
        name={name}
        type={field.type === "date" ? "date" : "text"}
        label={labelWithMark(fieldLabel(name, fields, t, i18n.language), eudr)}
        value={values.attributes[field.id] ?? ""}
        onChange={(event) => form.setAttribute(field.id, event.target.value)}
        required={required}
        error={!!fieldErrors[name]}
        helperText={errorText(name, customMaxLength(field.type))}
        size="small"
        fullWidth
        slotProps={{ htmlInput: input, inputLabel: { shrink: true } }}
      />
    );
  };

  const renderItem = (item: FormItem) => {
    switch (item.kind) {
      case "core":
        return renderCore(item.name, item.required, item.eudr);
      case "builtin":
        return textField(
          item.field.id as "region" | "association",
          item.required,
          item.eudr
        );
      case "custom":
        return renderCustom(item);
      case "documents":
        return documentsBlock;
    }
  };

  if (part === "area") return showArea ? renderCore("area", true, false) : null;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
      <Box component="section" aria-labelledby={mandatoryId} sx={GROUP}>
        <Box component="h3" id={mandatoryId} sx={EYEBROW}>
          {t("manualFarm:fields:mandatoryTitle")}
        </Box>
        {layout.mandatory.map(renderItem)}
      </Box>

      <Box component="section" aria-labelledby={optionalId} sx={GROUP}>
        <Box component="h3" id={optionalId} sx={EYEBROW}>
          {t("manualFarm:fields:optionalTitle")}
        </Box>
        {layout.optional.map(renderItem)}
      </Box>
      <Box
        component="p"
        sx={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: FLOW_COLORS.ink2 }}
      >
        {t("manualFarm:fields:eudrNote")}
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
