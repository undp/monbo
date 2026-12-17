import type { Metadata } from "next";
import { RuntimeConfigBoundary } from "@/components/reusable/RuntimeConfigBoundary";
import TranslationsProvider from "@/context/TranslationProvider";
import { LayoutProps } from "@/interfaces";
import initTranslations from "@/utils/i18n";

const namespaces = ["common", "admin"];

// Not linked from the public pages, and kept out of search engines.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children, params }: LayoutProps) {
  const { locale } = await params;
  const { resources } = await initTranslations(locale, namespaces);

  return (
    <RuntimeConfigBoundary locale={locale}>
      <TranslationsProvider
        locale={locale}
        namespaces={namespaces}
        resources={resources}
      >
        {children}
      </TranslationsProvider>
    </RuntimeConfigBoundary>
  );
}
