import { StyleSheet } from "@react-pdf/renderer";

const INK = "#1f2933";
const MUTED = "#5f6b76";
const LINE = "#d9dde1";
const TRACK = "#eceff2";

export const styles = StyleSheet.create({
  document: { fontFamily: "Roboto", letterSpacing: 0.15 },
  page: { padding: 30, fontSize: 9, color: INK },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 1,
    borderBottomColor: LINE,
    paddingBottom: 12,
    marginBottom: 14,
  },
  headerText: { flex: 1, paddingRight: 12 },
  logo: { width: 90, height: 32, objectFit: "contain" },
  title: { fontSize: 20, fontWeight: 700 },
  subtitle: { fontSize: 13, fontWeight: 500, marginTop: 4 },
  meta: { fontSize: 9, color: MUTED, marginTop: 2 },
  section: { marginBottom: 16 },
  sectionTitle: { fontSize: 12, fontWeight: 700, marginBottom: 6 },
  totals: { flexDirection: "row", gap: 6 },
  totalBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 4,
    padding: 6,
  },
  totalLabel: { fontSize: 8, fontWeight: 500, color: MUTED },
  totalValue: { fontSize: 18, fontWeight: 700, marginTop: 2 },
  totalDetail: { fontSize: 7.5, color: MUTED, marginTop: 2 },
  barRow: { flexDirection: "row", alignItems: "center", marginBottom: 5 },
  barLabel: { width: 110 },
  barTrack: {
    flex: 1,
    height: 10,
    backgroundColor: TRACK,
    flexDirection: "row",
    marginHorizontal: 8,
  },
  barFill: { height: 10 },
  barValue: { width: 90, textAlign: "right" },
  weeklyChart: { flexDirection: "row", alignItems: "flex-end", height: 90 },
  weeklyColumn: { flex: 1, alignItems: "center", justifyContent: "flex-end" },
  weeklyBar: { width: "60%", backgroundColor: "#2a78d6" },
  weeklyValue: { fontSize: 7, marginBottom: 2 },
  weeklyLabels: { flexDirection: "row", marginTop: 3, marginBottom: 8 },
  weeklyLabel: { flex: 1, fontSize: 7, color: MUTED, textAlign: "center" },
  tableHeader: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: INK,
    paddingBottom: 3,
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 0.5,
    borderBottomColor: LINE,
    paddingVertical: 3,
  },
  headCell: { fontSize: 8, fontWeight: 700, paddingRight: 4 },
  cell: { fontSize: 8, paddingRight: 4 },
  right: { textAlign: "right" },
  stackedBar: { flex: 1, height: 8, flexDirection: "row", marginRight: 4 },
  note: { fontSize: 8, color: MUTED, marginBottom: 3 },
  empty: { fontSize: 11, color: MUTED, marginTop: 8 },
});
