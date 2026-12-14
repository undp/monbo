import TranslationsProvider from "@/context/TranslationProvider";
import initTranslations from "@/utils/i18n";
import { RequireCountry } from "@/components/reusable/RequireCountry";
import { RuntimeConfigBoundary } from "@/components/reusable/RuntimeConfigBoundary";
import { FlowHeader } from "./FlowHeader";
import { FlowRouteEffects } from "./FlowRouteEffects";

// The flow header's texts, plus those of the analysis and report modals its
// stepper can open. `common` goes first: it is the fallback namespace, and it
// holds shared keys such as the testing-environment warning's `common:devWarning`.
const namespaces = [
  "common",
  "flow",
  "polygonValidation",
  "territorialAnalysis",
  "reportGeneration",
];

interface Props {
  locale: string;
  children: React.ReactNode;
}

/** A stage page under the flow header. Rendered by each stage's layout. The header
 * renders on the server; only the body waits for the country and `GET /config`. */
export const FlowLayout = async ({ locale, children }: Props) => {
  const { resources } = await initTranslations(locale, namespaces);

  return (
    <>
      <TranslationsProvider locale={locale} namespaces={namespaces} resources={resources}>
        <FlowHeader />
      </TranslationsProvider>
      <RequireCountry>
        <FlowRouteEffects />
        <RuntimeConfigBoundary locale={locale}>{children}</RuntimeConfigBoundary>
      </RequireCountry>
    </>
  );
};
