import React from "react";
import { Document, Image as ImagePDF, Page, Text, View } from "@react-pdf/renderer";
import type { TFunction } from "i18next";
import type { UsageBlock, UsageReport } from "@/api/adminUsage";
import {
  downloaded,
  funnelStages,
  OUTCOME_COLORS,
  stepOutcomes,
  weeklySeries,
} from "@/components/page/admin/usageChartData";
import { longFormatDateByLanguage } from "@/utils/dates";
import { assetUrl } from "../assets";
import { styles } from "./styles";

export interface UsageReportPdfProps {
  report: UsageReport;
  /** null: every country */
  country: string | null;
  countryName: (code: string) => string;
  t: TFunction;
  language: "es" | "en";
  generatedAt: Date;
}

export const usageReportFileName = (
  from: string,
  to: string,
  country: string | null
) => `monbo-usage_${from}_${to}${country ? `_${country}` : ""}.pdf`;

// Past this many weeks the labels under the bars would overlap
const MAX_LABELLED_WEEKS = 14;

const errorTotal = (block: { errors: UsageBlock["upload"]["errors"] }) =>
  block.errors.invalid_input + block.errors.server_error;

const hasEvents = (block: UsageBlock) =>
  block.sessions +
    block.upload.ok +
    errorTotal(block.upload) +
    block.validation.ok +
    errorTotal(block.validation) +
    block.analysis.ok +
    errorTotal(block.analysis) +
    block.reports.requested +
    downloaded(block) +
    block.reports.downloadErrors >
  0;

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View style={styles.section}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {children}
  </View>
);

const Cell = ({
  flex = 1,
  head = false,
  right = false,
  children,
}: {
  flex?: number;
  head?: boolean;
  right?: boolean;
  children: React.ReactNode;
}) => (
  <Text
    style={[head ? styles.headCell : styles.cell, right ? styles.right : {}, { flex }]}
  >
    {children}
  </Text>
);

export const UsageReportPage = ({
  report,
  country,
  countryName,
  t,
  language,
  generatedAt,
}: UsageReportPdfProps) => {
  const { totals, weekly } = report;
  const integer = new Intl.NumberFormat(language);
  const decimal = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
  const percentFormat = new Intl.NumberFormat(language, {
    style: "percent",
    maximumFractionDigits: 0,
  });
  const count = (value: number) => integer.format(value);
  const average = (value: number | null) => (value === null ? "—" : decimal.format(value));
  const percent = (value: number | null) =>
    value === null ? "—" : percentFormat.format(value / 100);
  const okErrors = (ok: number, errors: number) =>
    t("admin:usage:countries:okErrors", {
      count: errors,
      ok: count(ok),
      errors: count(errors),
    });
  const weekLabel = (weekStart: string) =>
    new Intl.DateTimeFormat(language, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(new Date(`${weekStart}T00:00:00Z`));

  const empty = !hasEvents(totals);
  const sessionsSum = report.byCountry.reduce((sum, row) => sum + row.sessions, 0);
  const sessionsSeries = weeklySeries(weekly, "sessions");
  const weeklyMax = Math.max(0, ...sessionsSeries);
  const outcomeLabels = [
    ["ok", t("admin:usage:outcomes:ok")],
    ["invalidInput", t("admin:usage:outcomes:invalidInput")],
    ["failed", t("admin:usage:outcomes:failed")],
  ] as const;

  const tiles = [
    {
      label: t("admin:usage:tiles:sessions"),
      value: count(totals.sessions),
      detail: t("admin:usage:tiles:sessionsDetail"),
    },
    {
      label: t("admin:usage:tiles:uploads"),
      value: count(totals.upload.ok),
      detail: t("admin:usage:tiles:avgFarms", {
        count: totals.upload.avgFarmsPerUpload ?? 0,
        value: average(totals.upload.avgFarmsPerUpload),
      }),
    },
    {
      label: t("admin:usage:tiles:analyses"),
      value: count(totals.analysis.ok),
      detail: t("admin:usage:tiles:analysisSessions", {
        count: totals.analysis.sessions,
        value: count(totals.analysis.sessions),
      }),
    },
    {
      label: t("admin:usage:tiles:reportsRequested"),
      value: count(totals.reports.requested),
      detail: t("admin:usage:tiles:requestedSessions", {
        count: totals.reports.requestedSessions,
        value: count(totals.reports.requestedSessions),
      }),
    },
    {
      label: t("admin:usage:tiles:reportsDownloaded"),
      value: count(downloaded(totals)),
      detail: t("admin:usage:tiles:downloadedFormats", {
        count: totals.reports.shared,
        pdf: count(totals.reports.downloaded.pdf),
        zip: count(totals.reports.downloaded.zip),
        shared: count(totals.reports.shared),
      }),
    },
  ];

  const countryColumns = [
    t("admin:usage:countries:uploads"),
    t("admin:usage:countries:avgFarms"),
    t("admin:usage:countries:validations"),
    t("admin:usage:countries:analyses"),
    t("admin:usage:countries:reportsRequested"),
    t("admin:usage:countries:reportsDownloaded"),
    t("admin:usage:pdf:shareOfSessions"),
  ];

  return (
    <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>{t("admin:usage:pdf:title")}</Text>
            <Text style={styles.subtitle}>
              {country === null ? t("admin:usage:country:all") : countryName(country)}
            </Text>
            <Text style={styles.meta}>
              {t("admin:usage:pdf:range", {
                from: longFormatDateByLanguage(report.from, language),
                to: longFormatDateByLanguage(report.to, language),
              })}
            </Text>
            <Text style={styles.meta}>
              {t("admin:usage:pdf:generated", {
                date: longFormatDateByLanguage(generatedAt, language),
              })}
            </Text>
          </View>
          <ImagePDF src={assetUrl("/images/Logo.png")} style={styles.logo} />
        </View>

        <Section title={t("admin:usage:pdf:totals")}>
          <View style={styles.totals}>
            {tiles.map((tile) => (
              <View key={tile.label} style={styles.totalBox} wrap={false}>
                <Text style={styles.totalLabel}>{tile.label}</Text>
                <Text style={styles.totalValue}>{tile.value}</Text>
                <Text style={styles.totalDetail}>{tile.detail}</Text>
              </View>
            ))}
          </View>
        </Section>

        {empty ? (
          <Text style={styles.empty}>{t("admin:usage:pdf:empty")}</Text>
        ) : (
          <>
            <Section title={t("admin:usage:funnel:title")}>
              {funnelStages(totals).map((stage) => (
                <View key={stage.stage} style={styles.barRow} wrap={false}>
                  <Text style={styles.barLabel}>{t(`admin:usage:funnel:${stage.stage}`)}</Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${stage.percent ?? 0}%`,
                          backgroundColor: stage.color,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.barValue}>
                    {count(stage.value)} · {percent(stage.percent)}
                  </Text>
                </View>
              ))}
            </Section>

            <Section title={t("admin:usage:outcomes:title")}>
              <View style={styles.tableHeader}>
                <Cell head flex={2}>
                  {" "}
                </Cell>
                {outcomeLabels.map(([key, label]) => (
                  <Cell key={key} head right>
                    {label}
                  </Cell>
                ))}
                <Cell head flex={3}>
                  {" "}
                </Cell>
              </View>
              {stepOutcomes(totals).map((row) => {
                const total = row.ok + row.invalidInput + row.failed;
                return (
                  <View key={row.step} style={styles.tableRow} wrap={false}>
                    <Cell flex={2}>{t(`admin:usage:steps:${row.step}`)}</Cell>
                    <Cell right>{count(row.ok)}</Cell>
                    <Cell right>{count(row.invalidInput)}</Cell>
                    <Cell right>{count(row.failed)}</Cell>
                    <View style={[styles.stackedBar, { flex: 3, marginLeft: 6 }]}>
                      {total > 0 &&
                        outcomeLabels.map(([key]) => (
                          <View
                            key={key}
                            style={{
                              width: `${(row[key] / total) * 100}%`,
                              height: 8,
                              backgroundColor: OUTCOME_COLORS[key],
                            }}
                          />
                        ))}
                    </View>
                  </View>
                );
              })}
            </Section>

            <Section title={t("admin:usage:pdf:weeklySessions")}>
              <View style={styles.weeklyChart}>
                {sessionsSeries.map((value, i) => (
                  <View key={weekly[i].weekStart} style={styles.weeklyColumn}>
                    {value > 0 && <Text style={styles.weeklyValue}>{count(value)}</Text>}
                    {weeklyMax > 0 && value > 0 && (
                      <View
                        style={[styles.weeklyBar, { height: `${(value / weeklyMax) * 80}%` }]}
                      />
                    )}
                  </View>
                ))}
              </View>
              <View style={styles.weeklyLabels}>
                {weekly.map((week, i) => (
                  <Text key={week.weekStart} style={styles.weeklyLabel}>
                    {weekly.length <= MAX_LABELLED_WEEKS ||
                    i === 0 ||
                    i === weekly.length - 1
                      ? weekLabel(week.weekStart)
                      : ""}
                  </Text>
                ))}
              </View>
              <View style={styles.tableHeader}>
                <Cell head flex={2}>
                  {t("admin:usage:pdf:week")}
                </Cell>
                <Cell head right>
                  {t("admin:usage:weekly:sessions")}
                </Cell>
                <Cell head right>
                  {t("admin:usage:weekly:analyses")}
                </Cell>
                <Cell head right>
                  {t("admin:usage:weekly:reportsDownloaded")}
                </Cell>
              </View>
              {weekly.map((week) => (
                <View key={week.weekStart} style={styles.tableRow} wrap={false}>
                  <Cell flex={2}>{longFormatDateByLanguage(week.weekStart, language)}</Cell>
                  <Cell right>{count(week.sessions)}</Cell>
                  <Cell right>{count(week.analysis.ok)}</Cell>
                  <Cell right>{count(downloaded(week))}</Cell>
                </View>
              ))}
            </Section>

            {country === null && (
              <Section title={t("admin:usage:countries:title")}>
                <View style={styles.tableHeader}>
                  <Cell head flex={1.6}>
                    {t("admin:usage:countries:country")}
                  </Cell>
                  {countryColumns.map((label) => (
                    <Cell key={label} head right>
                      {label}
                    </Cell>
                  ))}
                </View>
                {report.byCountry.map((row) => (
                  <View key={row.country} style={styles.tableRow} wrap={false}>
                    <Cell flex={1.6}>{countryName(row.country)}</Cell>
                    <Cell right>{okErrors(row.upload.ok, errorTotal(row.upload))}</Cell>
                    <Cell right>{average(row.upload.avgFarmsPerUpload)}</Cell>
                    <Cell right>
                      {okErrors(row.validation.ok, errorTotal(row.validation))}
                    </Cell>
                    <Cell right>{okErrors(row.analysis.ok, errorTotal(row.analysis))}</Cell>
                    <Cell right>{count(row.reports.requested)}</Cell>
                    <Cell right>{okErrors(downloaded(row), row.reports.downloadErrors)}</Cell>
                    <Cell right>
                      {sessionsSum > 0 ? percent((row.sessions / sessionsSum) * 100) : "—"}
                    </Cell>
                  </View>
                ))}
              </Section>
            )}
          </>
        )}

        <Section title={t("admin:usage:pdf:notes")}>
          <Text style={styles.note}>{t("admin:usage:pdf:noteSessions")}</Text>
          {country === null && (
            <Text style={styles.note}>{t("admin:usage:pdf:noteSessionsAcrossCountries")}</Text>
          )}
          <Text style={styles.note}>{t("admin:usage:pdf:noteSources")}</Text>
          <Text style={styles.note}>{t("admin:usage:outcomes:subtitle")}</Text>
        </Section>
    </Page>
  );
};

export const UsageReportDocument = (props: UsageReportPdfProps) => (
  <Document style={styles.document} title={props.t("admin:usage:pdf:title")}>
    <UsageReportPage {...props} />
  </Document>
);
