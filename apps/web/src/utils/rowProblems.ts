import { uniq } from "lodash";

/** What is wrong with one row of a file, kept by row so that deleting the row
 * drops its problems. */
export interface RowProblems {
  /** The other-country message, when the row declares a country other than the
   * selected one */
  otherCountry: string | null;
  /** The rest of the row's problems, in the order they were found */
  errors: string[];
  /** The mandatory columns a geo file's feature lacks (a GeoAttributeKey, or
   * `attr:<key>` for a custom field); always empty for an Excel row */
  missing: string[];
}

export const NO_ROW_PROBLEMS: RowProblems = {
  otherCountry: null,
  errors: [],
  missing: [],
};

/** The rows' problems as one list of messages: each other-country message once,
 * first, then the rest in row order. */
export const problemMessages = (problems: RowProblems[]): string[] => [
  ...uniq(
    problems.flatMap(({ otherCountry }) => (otherCountry ? [otherCountry] : []))
  ),
  ...problems.flatMap(({ errors }) => errors),
];
