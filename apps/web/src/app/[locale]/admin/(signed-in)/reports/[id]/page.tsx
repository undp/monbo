import { notFound } from "next/navigation";
import { AdminFieldsPageContent } from "@/components/page/admin/AdminFieldsPageContent";
import { CATEGORY_ID_PATTERN } from "@/components/page/admin/categoryFormState";

interface Props {
  params: Promise<{ locale: string; id: string }>;
}

export default async function AdminReportEditorPage({ params }: Props) {
  const { id } = await params;
  // Not an id the API could have given a report (the same slugs as categories)
  if (!CATEGORY_ID_PATTERN.test(id)) notFound();

  return <AdminFieldsPageContent reportId={id} />;
}
