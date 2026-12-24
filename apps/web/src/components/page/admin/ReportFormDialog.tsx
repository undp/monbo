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
  TextField,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import { AdminApiError } from "@/api/adminLayers";
import { createAdminReport, updateAdminReport } from "@/api/adminReports";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { AdminSessionContext } from "@/context/AdminSessionContext";
import type { AdminReport, ReportRefusal, ReportUpdate } from "@/interfaces/UploadReport";
import { apiParamsOptions } from "@/utils/apiParams";
import { AS_TEXT } from "@/utils/asText";
import { apiRefusalReason } from "./adminErrors";

const NAME_MAX = 100;
const DESCRIPTION_MAX = 1000;

interface Props {
  /** The report whose texts are edited, or null to create one. */
  report: AdminReport | null;
  onClose: () => void;
  /** The report as the API stored it. */
  onSaved: (report: AdminReport, created: boolean) => void;
  /** The report was deleted in another tab. */
  onMissing: () => void;
}

interface FormState {
  nameEs: string;
  nameEn: string;
  descriptionEs: string;
  descriptionEn: string;
}

const initialState = (report: AdminReport | null): FormState => ({
  nameEs: report?.name.es ?? "",
  nameEn: report?.name.en ?? "",
  descriptionEs: report?.description.es ?? "",
  descriptionEn: report?.description.en ?? "",
});

const validate = (form: FormState) => {
  const errors: Partial<Record<keyof FormState, string>> = {};
  for (const key of ["nameEs", "nameEn"] as const) {
    const length = form[key].trim().length;
    if (length < 1) errors[key] = "admin:reports:form:errors:nameRequired";
    else if (length > NAME_MAX) errors[key] = "admin:reports:form:errors:nameLength";
  }
  for (const key of ["descriptionEs", "descriptionEn"] as const) {
    if (form[key].trim().length > DESCRIPTION_MAX) {
      errors[key] = "admin:reports:form:errors:descriptionLength";
    }
  }
  return errors;
};

const codedRefusal = (error: unknown): Partial<ReportRefusal> | null => {
  if (!(error instanceof AdminApiError)) return null;
  const detail = error.detail;
  return detail && typeof detail === "object" && !Array.isArray(detail)
    ? (detail as Partial<ReportRefusal>)
    : null;
};

/** Creates a report type, or edits the names and descriptions of one. */
export const ReportFormDialog: React.FC<Props> = ({ report, onClose, onSaved, onMissing }) => {
  const { t } = useTranslation();
  const { withToken } = useContext(AdminSessionContext);
  const creating = report === null;
  const [form, setForm] = useState<FormState>(() => initialState(report));
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState<string | null>(null);
  const [nameRefusal, setNameRefusal] = useState<string | null>(null);
  const errors = validate(form);
  const set = (key: keyof FormState) => (event: React.ChangeEvent<HTMLInputElement>) => {
    if (key === "nameEs" || key === "nameEn") setNameRefusal(null);
    setForm((current) => ({ ...current, [key]: event.target.value }));
  };

  const names = { es: form.nameEs.trim(), en: form.nameEn.trim() };
  const descriptions = { es: form.descriptionEs.trim(), en: form.descriptionEn.trim() };

  const save = async () => {
    setAttempted(true);
    if (Object.keys(errors).length > 0) return;
    setSaving(true);
    setAlert(null);
    setNameRefusal(null);
    try {
      if (report === null) {
        const created = await withToken((token) =>
          createAdminReport(token, { name: names, description: descriptions })
        );
        onSaved(created, true);
        return;
      }
      const body: ReportUpdate = {
        ...((names.es !== report.name.es || names.en !== report.name.en) && { name: names }),
        ...((descriptions.es !== report.description.es ||
          descriptions.en !== report.description.en) && { description: descriptions }),
      };
      if (Object.keys(body).length === 0) {
        onClose();
        return;
      }
      const updated = await withToken((token) => updateAdminReport(token, report.id, body));
      onSaved(updated, false);
    } catch (e) {
      if (e instanceof AdminApiError && e.status === 404) {
        onMissing();
        return;
      }
      const saveError = t("admin:reports:form:saveError");
      const refusal = codedRefusal(e);
      if (refusal?.code === "report_name_used") {
        setNameRefusal(t(`admin:reports:refusals:${refusal.code}`));
      } else if (refusal?.code === "reports_cap") {
        const sentence = t(`admin:reports:refusals:${refusal.code}`, {
          ...apiParamsOptions(refusal.params ?? {}),
          ...AS_TEXT,
        });
        setAlert(`${saveError} ${sentence}`);
      } else {
        const reason = apiRefusalReason(e);
        setAlert(
          reason
            ? `${saveError} ${t("admin:layers:refused", { detail: reason, ...AS_TEXT })}`
            : saveError
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const textField = (
    key: keyof FormState,
    labelKey: string,
    maxLength: number,
    extraError?: string | null,
    multiline = false
  ) => {
    const problem = attempted ? errors[key] : undefined;
    return (
      <TextField
        label={t(labelKey)}
        value={form[key]}
        onChange={set(key)}
        error={!!problem || !!extraError}
        helperText={extraError ?? (problem ? t(problem, { max: maxLength }) : undefined)}
        disabled={saving}
        fullWidth
        size="small"
        multiline={multiline}
        minRows={multiline ? 2 : undefined}
        slotProps={{ htmlInput: { "aria-label": t(labelKey) } }}
      />
    );
  };

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        {t(creating ? "admin:reports:form:createTitle" : "admin:reports:form:editTitle")}
      </DialogTitle>
      <DialogContent
        sx={{ display: "flex", flexDirection: "column", gap: 2, paddingTop: "8px !important" }}
      >
        {alert !== null && <Alert severity="error">{alert}</Alert>}
        {textField("nameEs", "admin:reports:form:nameEs", NAME_MAX, nameRefusal)}
        {textField("nameEn", "admin:reports:form:nameEn", NAME_MAX)}
        {textField("descriptionEs", "admin:reports:form:descriptionEs", DESCRIPTION_MAX, null, true)}
        {textField("descriptionEn", "admin:reports:form:descriptionEn", DESCRIPTION_MAX, null, true)}
        {creating && (
          <>
            <Box sx={{ fontSize: 14, color: FLOW_COLORS.ink2 }}>
              {t("admin:reports:form:newNote")}
            </Box>
            <Box sx={{ fontSize: 14, color: FLOW_COLORS.ink2 }}>
              {t("admin:reports:form:permanent")}
            </Box>
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          {t("admin:reports:form:cancel")}
        </Button>
        <Button variant="contained" onClick={save} disabled={saving}>
          {t("admin:reports:form:save")}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
