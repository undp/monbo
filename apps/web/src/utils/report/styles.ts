import { StyleSheet } from "@react-pdf/renderer";

// The map page's image: the A4 width (595.28 pt) minus the page's padding, in the
// aspect ratio of the API's images (MapDefaults.OUTPUT_SIZE, 640×420). With another
// ratio the farm would be cut or banded.
const MAP_IMAGE_WIDTH = 595.28 - 2 * 30;
const MAP_IMAGE_HEIGHT = (MAP_IMAGE_WIDTH * 420) / 640;

// The start page's navy (`landing.navy` in config/theme.ts)
const COVER_NAVY = "#0A2440";

export const styles = StyleSheet.create({
  document: {
    fontFamily: "Roboto",
    letterSpacing: 0.15,
  },
  coverPage: {
    fontSize: 16,
    fontWeight: 500,
    color: "#FFFFFF",
    backgroundColor: COVER_NAVY,
    position: "relative",
  },
  coverImageBox: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "46%",
  },
  coverImage: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },
  // Keeps the white logos legible over any part of the photo
  coverImageShade: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: 110,
    backgroundColor: COVER_NAVY,
    opacity: 0.35,
  },
  coverTopBar: {
    position: "absolute",
    top: 28,
    left: 36,
    right: 36,
    flexDirection: "row",
    alignItems: "center",
  },
  coverBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  coverMonboLogo: {
    height: 18,
    width: (18 * 848) / 240,
  },
  coverSeparator: {
    width: 1,
    height: 18,
    backgroundColor: "#FFFFFF",
    opacity: 0.4,
  },
  coverUndpLogo: {
    height: 26,
    width: (26 * 59) / 120,
  },
  coverAnalysisId: {
    fontSize: 9,
    fontWeight: 500,
    letterSpacing: 1.2,
    opacity: 0.8,
    marginBottom: 16,
  },
  coverBlock: {
    position: "absolute",
    top: "46%",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 36,
  },
  coverTitleText: {
    fontSize: 32,
    fontWeight: 700,
  },
  contentPage: {
    fontSize: 11,
    color: "#3A3541",
    padding: 30,
    // Room for the fixed header and footer on pages that wrap
    paddingTop: 64,
    paddingBottom: 60,
  },
  pageHeader: {
    position: "absolute",
    top: 24,
    left: 30,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  pageHeaderMonboLogo: {
    height: 14,
    width: (14 * 848) / 240,
  },
  pageHeaderSeparator: {
    width: 1,
    height: 12,
    backgroundColor: "#000000",
    opacity: 0.2,
  },
  pageHeaderUndpLogo: {
    height: 18,
    width: (18 * 59) / 120,
  },
  layersBlock: {},
  presenceAnchor: {
    height: 0,
  },
  pageTitleContainer: {
    marginBottom: 14,
  },
  eyebrowText: {
    fontSize: 9,
    fontWeight: 500,
    letterSpacing: 1,
    color: "#1F6F8B",
    marginBottom: 4,
  },
  pageTitleText: {
    fontSize: 18,
    fontWeight: 500,
  },
  card: {
    backgroundColor: "#FAFAFA",
    borderWidth: 1,
    borderColor: "#DEDEDE",
    borderRadius: 5,
    padding: "8px 10px",
    marginBottom: 10,
  },
  cardRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dataGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  dataItem: {
    width: "33.33%",
    paddingVertical: 4,
    paddingRight: 8,
  },
  documents: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 12,
    maxWidth: "70%",
  },
  sectionTitleText: {
    fontWeight: 500,
  },
  sectionHeadingText: {
    fontSize: 13,
    fontWeight: 500,
    marginTop: 12,
    marginBottom: 8,
  },
  lightText: {
    color: "#000000",
    fontWeight: 400,
    opacity: 0.6,
  },
  smallLightText: {
    fontSize: 9,
    color: "#000000",
    fontWeight: 400,
    opacity: 0.6,
  },
  boldText: {
    color: "#000000",
    fontWeight: 500,
    opacity: 0.87,
  },
  bodyText: {
    lineHeight: "15px",
    marginBottom: 5,
  },
  resultsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  categoryCard: {
    borderWidth: 1,
    borderColor: "#DEDEDE",
    borderLeftWidth: 4,
    borderRadius: 5,
    marginBottom: 8,
  },
  categoryCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: "6px 10px",
    backgroundColor: "#FAFAFA",
  },
  categoryDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  layerResultBlock: {
    padding: "6px 10px",
    borderTop: "1px solid #EEEEEE",
  },
  layerResultRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  coverageNote: {
    fontSize: 9,
    marginTop: 3,
  },
  coverageNoteIncomplete: {
    color: "#8A5300",
    fontWeight: 500,
  },
  layerResultName: {
    flex: 1,
    paddingRight: 8,
  },
  layerResultFinding: {
    width: 70,
    alignItems: "flex-end",
    marginRight: 10,
  },
  resultChip: {
    borderRadius: 10,
    padding: "3px 8px",
    fontSize: 8,
    fontWeight: 500,
    alignSelf: "flex-start",
  },
  resultChipCompact: {
    borderRadius: 8,
    padding: "3px 4px",
    fontSize: 7,
  },
  blueLink: {
    color: "#0D6EFD",
    textDecoration: "underline",
  },
  mapImageContainer: {
    marginTop: 6,
    width: "100%",
  },
  mapImage: {
    width: MAP_IMAGE_WIDTH,
    height: MAP_IMAGE_HEIGHT,
    // Never crops: if the ratios drift, the image gets bands, not a cut farm.
    objectFit: "contain",
  },
  captionText: {
    fontSize: 9,
    marginTop: 5,
    opacity: 0.6,
  },
  inlineRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  formulaBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1F3A4D",
    color: "#FFFFFF",
    borderRadius: 6,
    padding: "12px 16px",
    marginVertical: 8,
  },
  formulaLabel: {
    fontWeight: 500,
  },
  formulaSign: {
    marginHorizontal: 10,
  },
  formulaFraction: {
    alignItems: "center",
    fontSize: 10,
  },
  formulaBar: {
    height: 1,
    alignSelf: "stretch",
    backgroundColor: "#FFFFFF",
    marginVertical: 3,
  },
  table: {
    borderWidth: 1,
    borderColor: "#DEDEDE",
    borderRadius: 5,
    fontSize: 9,
  },
  tableRow: {
    flexDirection: "row",
    borderTop: "1px solid #EEEEEE",
  },
  tableHeaderRow: {
    backgroundColor: "#F5F5F5",
    borderTop: "none",
  },
  tableHeaderText: {
    fontWeight: 500,
  },
  tableCell: {
    padding: "5px 6px",
  },
  labelsCell: {
    gap: 3,
  },
  coverIncludes: {
    marginTop: 24,
  },
  coverIncludesTitle: {
    fontSize: 9,
    fontWeight: 400,
    letterSpacing: 1,
    marginBottom: 8,
  },
  coverCategories: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  coverCategoryChip: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.4)",
    borderRadius: 12,
    padding: "4px 10px",
    fontSize: 12,
    fontWeight: 400,
  },
  coverCategoryCount: {
    opacity: 0.7,
  },
  coverDetails: {
    position: "absolute",
    bottom: 36,
    left: 36,
    right: 36,
    flexDirection: "row",
    gap: 16,
  },
  coverDetail: {
    flex: 1,
  },
  coverDetailLabel: {
    fontSize: 7.5,
    fontWeight: 400,
    letterSpacing: 1,
    color: "#8FB8DE",
    marginBottom: 4,
  },
  coverDetailValue: {
    fontSize: 11,
    fontWeight: 500,
    // The row grows up from the page's foot: capped, many associations can't reach the title
    maxLines: 3,
    textOverflow: "ellipsis",
  },
  appendixPageSubtitleText: {
    fontSize: 14,
    fontWeight: 500,
    marginTop: 20,
    marginBottom: 12,
  },
  appendixPageBodyText: {
    fontWeight: 400,
    lineHeight: "23px",
  },
  appendixPageTableRow: {
    border: "0.8px solid #DEDEDE",
    display: "flex",
    flexDirection: "row",
  },
  mapsExplanationPageTableRow: {
    minHeight: 60,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any,
  appendixPageTableFirstRow: {
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any,
  appendixPageTableLastRow: {
    borderBottomLeftRadius: 5,
    borderBottomRightRadius: 5,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any,
  appendixPageTableLeftCell: {
    backgroundColor: "#F9F9F9",
    padding: "8px",
    flex: 1,
    display: "flex",
    justifyContent: "center",
    fontWeight: 500,
  },
  appendixPageTableRightCell: {
    padding: "8px 10px",
    flex: 2,
    display: "flex",
    justifyContent: "center",
    lineHeight: "18px",
  },
  footer: {
    position: "absolute",
    bottom: 20, // Distance from the bottom edge
    left: 30,
    right: 30,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    fontSize: 10,
  },
  footerLeft: {
    flexDirection: "column",
  },
  footerIdText: {
    fontSize: 8,
    color: "#000000",
    fontWeight: 400,
    opacity: 0.6,
  },
  footerLightText: {
    color: "#000000",
    fontWeight: 400,
    opacity: 0.6,
  },
  summaryStats: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 6,
  },
  summaryStat: {
    flex: 1,
    backgroundColor: "#FAFAFA",
    borderWidth: 1,
    borderColor: "#DEDEDE",
    borderRadius: 5,
    padding: "8px 10px",
  },
  summaryStatValue: {
    fontSize: 20,
    fontWeight: 500,
  },
  summaryCell: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
});
