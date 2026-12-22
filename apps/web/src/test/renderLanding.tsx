import { useEffect, useMemo, useState, type ReactElement, type ReactNode } from "react";
import { act, render } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import theme from "@/config/theme";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import type { UploadField } from "@/interfaces/UploadField";
import { createTestI18n, type TestLocale } from "./i18n";
import { makeDataContext } from "./renderWithData";

interface RenderLandingOptions {
  locale?: TestLocale;
  // The selected country at first; choosing another one really changes it.
  selectedCountry?: string | null;
  // The rest of the DataContext value (setters are spies).
  context?: Partial<DataContextValue>;
}

type SetUploadFields = (fields: UploadField[] | null, error: boolean) => void;

const CountryState = ({
  initial,
  context,
  onFieldsControl,
  children,
}: {
  initial: string | null;
  context: Partial<DataContextValue>;
  onFieldsControl: (set: SetUploadFields) => void;
  children: ReactNode;
}) => {
  const [selectedCountry, setSelectedCountry] = useState(initial);
  const [countryPrompt, setCountryPrompt] = useState(context.countryPrompt ?? null);
  const [uploadFields, setUploadFields] = useState(context.uploadFields ?? null);
  const [uploadFieldsError, setUploadFieldsError] = useState(
    context.uploadFieldsError ?? false
  );
  useEffect(() => {
    onFieldsControl((fields, error) => {
      setUploadFields(fields);
      setUploadFieldsError(error);
    });
  }, [onFieldsControl]);
  const value = useMemo(
    () =>
      makeDataContext({
        ...context,
        selectedCountry,
        setSelectedCountry,
        countryPrompt,
        setCountryPrompt,
        uploadFields,
        uploadFieldsError,
      }),
    [context, selectedCountry, countryPrompt, uploadFields, uploadFieldsError]
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

/**
 * Renders a start page component with the app's theme and translations, the
 * countries CO, CR and EC available, and a selected country, the country prompt (with
 * what it resumes) and the upload fields held in real state. The result's
 * `setUploadFields` changes the fields afterwards, as `GET /fields` answering would.
 */
export const renderLanding = async (
  ui: ReactElement,
  { locale = "es", selectedCountry = null, context = {} }: RenderLandingOptions = {}
) => {
  const i18n = await createTestI18n(locale);
  const fullContext = {
    availableCountries: ["CO", "CR", "EC"],
    availableCountriesLoaded: true,
    ...context,
  };
  let setFields: SetUploadFields | undefined;
  const rendered = render(
    <ThemeProvider theme={theme}>
      <I18nextProvider i18n={i18n}>
        <CountryState
          initial={selectedCountry}
          context={fullContext}
          onFieldsControl={(set) => {
            setFields = set;
          }}
        >
          {ui}
        </CountryState>
      </I18nextProvider>
    </ThemeProvider>
  );
  const setUploadFields = (fields: UploadField[] | null, error = false) =>
    act(() => setFields?.(fields, error));
  return { ...rendered, setUploadFields };
};
