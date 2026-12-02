"use client";

import React, { useContext, useState } from "react";
import { Alert, Box, Button } from "@mui/material";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import { saveAs } from "file-saver";
import { useTranslation } from "react-i18next";
import { downloadAdminUsageEvents } from "@/api/adminUsage";
import { AdminSessionContext } from "@/context/AdminSessionContext";

// Named here, not from Content-Disposition: the admin API is cross-origin and
// CORS would have to expose that header.
export const usageEventsFileName = (
  from: string,
  to: string,
  country: string | null
) => `monbo-usage-events_${from}_${to}${country ? `_${country}` : ""}.csv`;

type Props = {
  from: string;
  to: string;
  country: string | null;
  disabled: boolean;
};

export const UsageDownloads: React.FC<Props> = ({ from, to, country, disabled }) => {
  const { t } = useTranslation();
  const { withToken } = useContext(AdminSessionContext);
  const [downloading, setDownloading] = useState(false);
  const [failed, setFailed] = useState(false);

  const downloadEvents = async () => {
    setDownloading(true);
    setFailed(false);
    try {
      const blob = await withToken((token) =>
        downloadAdminUsageEvents(token, from, to, country)
      );
      saveAs(blob, usageEventsFileName(from, to, country));
    } catch {
      setFailed(true);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Box>
      <Button
        variant="outlined"
        startIcon={<FileDownloadOutlinedIcon />}
        disabled={disabled || downloading}
        onClick={downloadEvents}
      >
        {t("admin:usage:downloads:events")}
      </Button>
      {failed && (
        <Alert severity="error" sx={{ marginTop: 1 }}>
          {t("admin:usage:downloads:eventsError")}
        </Alert>
      )}
    </Box>
  );
};
