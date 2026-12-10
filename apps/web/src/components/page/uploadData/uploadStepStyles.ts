import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import type { CountryFile } from "@/utils/countryFiles";

export interface HowToLink {
  label: string;
  /** A static file; absent on a generated one. */
  href?: string;
  /** One of the selected country's generated files, shown with a download icon. */
  file?: CountryFile;
}

/** A link of the "how to" panel: blue text, also on its buttons. */
export const HOW_TO_LINK = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.5,
  padding: 0,
  border: "none",
  background: "none",
  font: "inherit",
  fontSize: 14,
  fontWeight: 500,
  color: FLOW_COLORS.blue,
  textDecoration: "none",
  cursor: "pointer",
  "&:hover": { textDecoration: "underline" },
} as const;
