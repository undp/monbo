"use client";

import React, { useContext, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormHelperText,
  FormLabel,
  Radio,
  RadioGroup,
  TextField,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import { createAdminField, updateAdminField } from "@/api/adminFields";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { AdminSessionContext } from "@/context/AdminSessionContext";
import type {
  CustomFieldType,
  FieldCreate,
  FieldUpdate,
  UploadField,
} from "@/interfaces/UploadField";
import { AS_TEXT } from "@/utils/asText";
import { apiRefusalReason } from "./adminErrors";
import { adminLanguage } from "./adminLayerText";
import { codedRefusalMessage, fieldRefusalMessage } from "./fieldRefusals";
import { editableParts } from "./fieldRules";

const LABEL_MAX = 60;
const EXAMPLE_MAX = 100;
const TYPES: CustomFieldType[] = ["text", "number", "date", "link"];

interface Props {
  /** The report the field is created in or edited for. */
  reportId: string;
  /** The field to edit, or null to create one. */
  field: UploadField | null;
  /** The country's fields: a refusal names the other field by its label. */
  fields: UploadField[];
  onClose: () => void;
  /** The field as the API stored it. */
  onSaved: (field: UploadField, created: boolean) => void;
}

interface FormState {
  labelEs: string;
  labelEn: string;
  type: CustomFieldType | "";
  exampleEs: string;
  exampleEn: string;
}

const initialState = (field: UploadField | null): FormState => ({
  labelEs: field?.label.es ?? "",
  labelEn: field?.label.en ?? "",
  type: field?.kind === "custom" ? field.type : "",
  exampleEs: field?.kind === "custom" ? (field.example?.es ?? "") : "",
  exampleEn: field?.kind === "custom" ? (field.example?.en ?? "") : "",
});

/** The first problem of the form as an i18n key, or null when it can be sent. */
const validate = (form: FormState, creating: boolean, parts: ReturnType<typeof editableParts>) => {
  const errors: Partial<Record<keyof FormState, string>> = {};
  if (parts.label) {
    for (const key of ["labelEs", "labelEn"] as const) {
      const length = form[key].trim().length;
      if (length < 1) errors[key] = "admin:fields:form:errors:labelRequired";
      else if (length > LABEL_MAX) errors[key] = "admin:fields:form:errors:labelLength";
    }
  }
  if (creating && !form.type) errors.type = "admin:fields:form:errors:typeRequired";
  if (parts.example) {
    const es = form.exampleEs.trim();
    const en = form.exampleEn.trim();
    if (es || en) {
      for (const [key, value] of [["exampleEs", es], ["exampleEn", en]] as const) {
        if (!value) errors[key] = "admin:fields:form:errors:exampleBoth";
        else if (value.length > EXAMPLE_MAX) errors[key] = "admin:fields:form:errors:exampleLength";
      }
    }
  }
  return errors;
};

/** Creates a custom field, or edits a field's labels and example. */
export const FieldFormDialog: React.FC<Props> = ({
  reportId,
  field,
  fields,
  onClose,
  onSaved,
}) => {
  const { t, i18n } = useTranslation();
  const { withToken } = useContext(AdminSessionContext);
  const creating = field === null;
  const parts = field ? editableParts(field) : { label: true, example: true, type: true };
  const [form, setForm] = useState<FormState>(() => initialState(field));
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const errors = validate(form, creating, parts);
  const shown = (key: keyof FormState) => (attempted ? errors[key] : undefined);
  const set = (key: keyof FormState) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const example =
    parts.example && form.exampleEs.trim() && form.exampleEn.trim()
      ? { es: form.exampleEs.trim(), en: form.exampleEn.trim() }
      : undefined;
  const label = { es: form.labelEs.trim(), en: form.labelEn.trim() };

  const save = async () => {
    setAttempted(true);
    if (Object.keys(errors).length > 0) return;
    setSaving(true);
    setRefusal(null);
    try {
      if (field === null) {
        if (!form.type) return;
        const body: FieldCreate = {
          label,
          type: form.type,
          ...(example && { example }),
        };
        const created = await withToken((token) => createAdminField(token, reportId, body));
        onSaved(created, true);
      } else {
        const labelChanged = label.es !== field.label.es || label.en !== field.label.en;
        const sendLabel = parts.label && (field.kind === "custom" || labelChanged);
        const body: FieldUpdate = {
          ...(sendLabel && { label }),
          ...(parts.example && { example: example ?? null }),
        };
        if (Object.keys(body).length === 0) {
          onClose();
          return;
        }
        const updated = await withToken((token) => updateAdminField(token, reportId, field.id, body));
        onSaved(updated, false);
      }
    } catch (e) {
      const saveError = t("admin:fields:form:saveError");
      const translated = fieldRefusalMessage(e, t, fields, adminLanguage(i18n.language));
      const reason = apiRefusalReason(e) ?? codedRefusalMessage(e);
      setRefusal(
        translated
          ? `${saveError} ${translated}`
          : reason
            ? `${saveError} ${t("admin:layers:refused", { detail: reason, ...AS_TEXT })}`
            : saveError
      );
    } finally {
      setSaving(false);
    }
  };

  const textField = (key: keyof FormState, labelKey: string, maxLength: number) => (
    <TextField
      label={t(labelKey)}
      value={form[key]}
      onChange={set(key)}
      error={!!shown(key)}
      helperText={shown(key) ? t(shown(key) as string, { max: maxLength }) : undefined}
      disabled={saving}
      fullWidth
      size="small"
      slotProps={{ htmlInput: { "aria-label": t(labelKey) } }}
    />
  );

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        {creating ? t("admin:fields:form:createTitle") : t("admin:fields:form:editTitle")}
      </DialogTitle>
      <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2, paddingTop: "8px !important" }}>
        {refusal !== null && <Alert severity="error">{refusal}</Alert>}
        {field && field.kind === "custom" && (
          <Box sx={{ fontSize: 14, color: FLOW_COLORS.ink2 }}>
            {t("admin:fields:form:fixed", {
              type: t(`admin:fields:types:${field.type}:name`),
              key: field.id,
              ...AS_TEXT,
            })}
          </Box>
        )}
        {parts.label && (
          <>
            {textField("labelEs", "admin:fields:form:labelEs", LABEL_MAX)}
            {textField("labelEn", "admin:fields:form:labelEn", LABEL_MAX)}
          </>
        )}
        {creating && (
          <FormControl error={!!shown("type")} disabled={saving}>
            <FormLabel>{t("admin:fields:form:type")}</FormLabel>
            <RadioGroup
              value={form.type}
              onChange={(_, value) => setForm((current) => ({ ...current, type: value as CustomFieldType }))}
            >
              {TYPES.map((type) => (
                <FormControlLabel
                  key={type}
                  value={type}
                  control={<Radio size="small" />}
                  label={
                    <Box>
                      <Box sx={{ fontSize: 14, fontWeight: 600 }}>
                        {t(`admin:fields:types:${type}:name`)}
                      </Box>
                      <Box sx={{ fontSize: 12, color: FLOW_COLORS.muted }}>
                        {t(`admin:fields:types:${type}:description`)}
                      </Box>
                    </Box>
                  }
                />
              ))}
            </RadioGroup>
            {shown("type") && <FormHelperText>{t(shown("type") as string)}</FormHelperText>}
          </FormControl>
        )}
        {parts.example && (
          <>
            <Box sx={{ fontSize: 14, color: FLOW_COLORS.ink2 }}>{t("admin:fields:form:exampleHint")}</Box>
            {textField("exampleEs", "admin:fields:form:exampleEs", EXAMPLE_MAX)}
            {textField("exampleEn", "admin:fields:form:exampleEn", EXAMPLE_MAX)}
          </>
        )}
        {creating && (
          <Box sx={{ fontSize: 14, color: FLOW_COLORS.ink2 }}>{t("admin:fields:form:permanent")}</Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          {t("admin:fields:form:cancel")}
        </Button>
        <Button variant="contained" onClick={save} disabled={saving}>
          {t("admin:fields:form:save")}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
